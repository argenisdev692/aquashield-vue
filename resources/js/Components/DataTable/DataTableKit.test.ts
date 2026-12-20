// @vitest-environment jsdom
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SimpleColumn } from '@/lib/data-table';
import { a11yViolations } from '@/test/a11y';
import DataTableKit from './DataTableKit.vue';

interface Row {
    uuid: string;
    name: string;
    deleted?: boolean;
}

const columns: SimpleColumn<Row>[] = [{ accessorKey: 'name', header: 'Name' }];

const data: Row[] = [
    { uuid: '1', name: 'Ada' },
    { uuid: '2', name: 'Grace' },
];

enableAutoUnmount(afterEach);

const render = (props: Record<string, unknown> = {}, slots: Record<string, string> = {}) =>
    mount(DataTableKit, {
        attachTo: document.body,
        props: {
            columns,
            data,
            total: data.length,
            page: 1,
            perPage: 15,
            search: '',
            sort: null,
            ...props,
        } as never,
        slots,
    });

const searchValue = (wrapper: ReturnType<typeof render>) =>
    wrapper.find<HTMLInputElement>('input').element.value;

const button = (label: string): HTMLButtonElement | undefined =>
    Array.from(document.querySelectorAll('button')).find(
        (candidate) => candidate.textContent?.trim() === label,
    );

const checkboxes = (wrapper: ReturnType<typeof render>) => wrapper.findAll('[role="checkbox"]');

describe('DataTableKit search', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('debounces the visit instead of firing per keystroke', async () => {
        const wrapper = render();

        await wrapper.find('input').setValue('ac');
        await vi.advanceTimersByTimeAsync(299);
        expect(wrapper.emitted('update:search')).toBeUndefined();

        await vi.advanceTimersByTimeAsync(1);
        expect(wrapper.emitted('update:search')).toEqual([['ac']]);
    });

    it('never sends a single character', async () => {
        const wrapper = render();

        await wrapper.find('input').setValue('a');
        await vi.advanceTimersByTimeAsync(5_000);

        expect(wrapper.emitted('update:search')).toBeUndefined();
    });

    it('clears a committed search when the draft drops below the minimum', async () => {
        const wrapper = render({ search: 'acme' });

        await wrapper.find('input').setValue('a');
        await vi.advanceTimersByTimeAsync(300);

        expect(wrapper.emitted('update:search')).toEqual([['']]);
    });

    it('does not re-send the value the server echoed back', async () => {
        const wrapper = render();

        await wrapper.find('input').setValue('acme');
        await vi.advanceTimersByTimeAsync(300);
        await wrapper.setProps({ search: 'acme' } as never);
        await vi.advanceTimersByTimeAsync(5_000);

        expect(wrapper.emitted('update:search')).toHaveLength(1);
    });

    it('adopts a search that changed outside the input', async () => {
        const wrapper = render({ search: 'acme' });

        expect(searchValue(wrapper)).toBe('acme');

        await wrapper.setProps({ search: '' } as never);

        expect(searchValue(wrapper)).toBe('');
    });
});

describe('DataTableKit search box', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('keeps the space being typed when the server echoes the trimmed search', async () => {
        const wrapper = render();

        await wrapper.find('input').setValue('ada ');
        await vi.advanceTimersByTimeAsync(300);
        await wrapper.setProps({ search: 'ada' } as never);

        expect(searchValue(wrapper)).toBe('ada ');
    });

    it('leaves focus in the box after clearing it', async () => {
        const wrapper = render();
        await wrapper.find('input').setValue('ada');
        const clear = wrapper.find<HTMLButtonElement>('button[aria-label="Clear search"]');

        clear.element.focus();
        await clear.trigger('click');

        expect(document.activeElement).toBe(wrapper.find('input').element);
    });
});

describe('DataTableKit accessibility', () => {
    it('has no structural violations with selection, search and the toolbar', async () => {
        const wrapper = render(
            {
                title: 'All users',
                description: 'Staff accounts and their lifecycle state.',
                canBulkDelete: true,
                selectionLabel: (row: Row) => row.name,
            },
            { rowActions: '<button type="button">Open</button>' },
        );
        await flushPromises();

        expect(await a11yViolations(wrapper.element as HTMLElement)).toEqual([]);
    }, 15_000);

    it('exposes the scroller, sort state and loading state', () => {
        const wrapper = render({
            title: 'All leads',
            loading: true,
            sort: { field: 'name', direction: 'desc' },
        });

        expect(wrapper.find('[role="region"]').attributes('tabindex')).toBe('0');
        expect(wrapper.find('[role="status"]').text()).toContain('Loading table rows');
        expect(wrapper.attributes('aria-busy')).toBe('true');
        expect(wrapper.find('th').attributes('aria-sort')).toBe('descending');
    });
});

describe('DataTableKit server-first interactions', () => {
    it('asks the server to sort instead of reordering rows', async () => {
        const wrapper = render({ sort: { field: 'name', direction: 'asc' } });

        await wrapper.find('th button').trigger('click');

        expect(wrapper.emitted('update:sort')).toEqual([[{ field: 'name', direction: 'desc' }]]);
        expect(wrapper.findAll('tbody tr').map((row) => row.text())).toEqual(['Ada', 'Grace']);
    });

    it('offers a way back when the current page is empty', async () => {
        const wrapper = render({ data: [], total: 15, page: 2 });

        expect(wrapper.text()).toContain('This page is empty');

        button('Go to page 1')?.click();

        expect(wrapper.emitted('update:page')).toEqual([[1]]);
    });

    it('renders a cell slot', () => {
        const wrapper = render({}, { 'cell-name': '<strong>{{ params.row.name }}!</strong>' });

        expect(wrapper.find('tbody strong').exists()).toBe(true);
    });
});

describe('DataTableKit selection', () => {
    it('clears the page selection when the server replaces the rows', async () => {
        const wrapper = render({ canBulkDelete: true });

        await checkboxes(wrapper)[1]!.trigger('click');
        expect(wrapper.emitted('selectionChange')?.at(-1)?.[1]).toEqual([data[0]]);

        await wrapper.setProps({ data: [{ uuid: '9', name: 'Hedy' }] } as never);
        await flushPromises();

        expect(wrapper.text()).not.toContain('1 selected');
    });

    it('can keep the selection while the same rows come back in the same state', async () => {
        const wrapper = render({
            canBulkDelete: true,
            keepSelectionForSameRows: true,
            rowState: (row: Row) => (row.deleted ? 'deleted' : 'default'),
        });
        await checkboxes(wrapper)[1]!.trigger('click');

        await wrapper.setProps({ data: data.map((row) => ({ ...row })) } as never);
        await flushPromises();
        expect(wrapper.text()).toContain('1 selected');

        await wrapper.setProps({ data: [{ ...data[0]!, deleted: true }, data[1]!] } as never);
        await flushPromises();
        expect(wrapper.text()).not.toContain('1 selected');
    });

    it('sends only the rows the chosen bulk action applies to', async () => {
        const mixed: Row[] = [
            { uuid: '1', name: 'Ada' },
            { uuid: '2', name: 'Grace', deleted: true },
        ];
        const wrapper = render({
            data: mixed,
            canBulkDelete: true,
            canBulkRestore: true,
            rowState: (row: Row) => (row.deleted ? 'deleted' : 'default'),
        });

        await checkboxes(wrapper)[0]!.trigger('click');
        button('Restore')?.click();
        expect(wrapper.emitted('bulkRestore')).toEqual([[[mixed[1]]]]);

        button('Delete')?.click();
        await flushPromises();
        expect(document.body.textContent).toContain('Delete 1 record?');

        const confirm = Array.from(
            document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button'),
        ).find((candidate) => candidate.textContent?.trim() === 'Delete');
        confirm?.click();

        expect(wrapper.emitted('bulkDelete')).toEqual([[[mixed[0]]]]);
    });
});

describe('DataTableKit keyboard and announcements', () => {
    it('keeps focus on a paging button while its visit loads', async () => {
        const wrapper = render({ total: 40, page: 2 });
        const next = wrapper.get<HTMLButtonElement>('[aria-label="Next page"]');
        next.element.focus();

        await wrapper.setProps({ loading: true } as never);

        expect(next.element.disabled).toBe(false);
        expect(next.attributes('aria-disabled')).toBe('true');
        expect(document.activeElement).toBe(next.element);

        await next.trigger('click');
        expect(wrapper.emitted('update:page')).toBeUndefined();
    });

    it('does not page past either end', async () => {
        const wrapper = render();

        await wrapper.get('[aria-label="Previous page"]').trigger('click');
        await wrapper.get('[aria-label="Next page"]').trigger('click');

        expect(wrapper.emitted('update:page')).toBeUndefined();
    });

    it('announces what the table shows, including nothing', async () => {
        const wrapper = render();
        const status = () => wrapper.get('[role="status"]').text();
        expect(status()).toBe('Showing 1 to 2 of 2 records');

        await wrapper.setProps({ data: [], total: 0, search: 'zz' } as never);

        expect(status()).toBe('No matching records');
    });
});
