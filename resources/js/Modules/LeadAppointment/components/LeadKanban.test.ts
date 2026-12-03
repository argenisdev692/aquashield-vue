// @vitest-environment jsdom
import '@/test/observers';
import { PiniaColada, useQueryCache } from '@pinia/colada';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { a11yViolations } from '@/test/a11y';

/**
 * The board offers only the transitions the server said are legal, posts the
 * stage change for the chosen card, and keeps keyboard users oriented.
 */
interface VisitOptions {
    onSuccess?: () => void;
    onError?: (errors: Record<string, string>) => void;
    onFinish?: () => void;
}

const { post } = vi.hoisted(() => ({
    post: vi.fn<(url: string, data: unknown, options: VisitOptions) => void>(),
}));

vi.mock('@inertiajs/vue3', async () => ({
    router: { post },
    Link: (await import('@/test/inertia')).LinkStub,
}));

import LeadKanban from './LeadKanban.vue';

type Card = Modules.LeadAppointment.Application.Dtos.LeadCardData;
type Column = Modules.LeadAppointment.Application.Dtos.LeadBoardColumnData;

const card = (overrides: Partial<Card> = {}): Card => ({
    uuid: 'lead-1',
    full_name: 'Ada Lovelace',
    phone: '555-0100',
    city: 'Dallas',
    state: 'TX',
    region: 'dallas',
    source: 'website',
    status: 'new',
    is_emergency: false,
    is_spam: false,
    last_contacted_at: null,
    inspection_at: null,
    created_at: '2026-11-01T12:00:00+00:00',
    ...overrides,
});

const columns: Column[] = [
    { status: 'new', label: 'New', total: 1, leads: [card()] },
    { status: 'contacted', label: 'Contacted', total: 0, leads: [] },
];

const base = {
    columns,
    transitions: { new: ['contacted'], contacted: [] },
    canUpdate: true,
    selectable: true,
};

enableAutoUnmount(afterEach);
beforeEach(() => post.mockReset());

const render = (props: Partial<InstanceType<typeof LeadKanban>['$props']> = {}) => {
    const pinia = createPinia();
    setActivePinia(pinia);

    return mount(LeadKanban, {
        attachTo: document.body,
        props: { ...base, ...props },
        global: { plugins: [pinia, PiniaColada] },
    });
};

const trigger = (): HTMLButtonElement | null =>
    document.querySelector<HTMLButtonElement>('button[data-card="lead-1"]');

const openMenu = async (): Promise<HTMLElement[]> => {
    trigger()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await flushPromises();

    return [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')];
};

describe('LeadKanban', () => {
    it('offers only the transitions the server allows', async () => {
        render();

        const items = await openMenu();

        expect(items.map((item) => item.textContent?.trim())).toEqual(['Contacted']);
        expect(post).not.toHaveBeenCalled();
    });

    it('posts the new stage only when an option is activated', async () => {
        render();

        const [option] = await openMenu();
        option!.click();
        await flushPromises();

        expect(post).toHaveBeenCalledTimes(1);
        expect(post.mock.calls[0]![0]).toBe('/leads/lead-1/status');
        expect(post.mock.calls[0]![1]).toEqual({ status: 'contacted', note: null });
        expect(post.mock.calls[0]![2]).toEqual(
            expect.objectContaining({ preserveScroll: true, preserveState: true }),
        );
    });

    it('locks writes while moving, announces the move and refreshes client reads', async () => {
        const wrapper = render();
        const cache = useQueryCache();
        const key = ['lead-appointment', 'leads-panel', 'test'];
        cache.setQueryData(key, {});

        const [option] = await openMenu();
        option!.click();
        await flushPromises();

        expect(trigger()!.disabled).toBe(true);
        expect(wrapper.emitted('movingChange')).toEqual([[true]]);

        const options = post.mock.calls[0]![2];
        options.onSuccess?.();
        options.onFinish?.();
        await flushPromises();

        expect(wrapper.text()).toContain('Ada Lovelace moved to Contacted.');
        expect(wrapper.emitted('movingChange')).toEqual([[true], [false]]);
        expect(cache.getEntries({ key })[0]?.when).toBe(0);
    });

    it('puts focus back on the card after a move recreates it', async () => {
        const wrapper = render();

        const [option] = await openMenu();
        option!.click();
        await flushPromises();

        const options = post.mock.calls[0]![2];
        await wrapper.setProps({
            columns: [
                { status: 'new', label: 'New', total: 0, leads: [] },
                {
                    status: 'contacted',
                    label: 'Contacted',
                    total: 1,
                    leads: [card({ status: 'contacted' })],
                },
            ],
            transitions: { contacted: ['qualified'] },
        });
        (document.activeElement as HTMLElement | null)?.blur();
        options.onSuccess?.();
        options.onFinish?.();
        await flushPromises();

        expect(document.activeElement).toBe(trigger());
    });

    it('keeps focus where the user put it while the move was in flight', async () => {
        render();

        const [option] = await openMenu();
        option!.click();
        await flushPromises();

        const board = document.querySelector<HTMLElement>('[aria-label="Lead pipeline board"]')!;
        const title = [...board.querySelectorAll('button')].find(
            (button) => button.textContent?.trim() === 'Ada Lovelace',
        )!;
        title.focus();
        post.mock.calls[0]![2].onSuccess?.();
        post.mock.calls[0]![2].onFinish?.();
        await flushPromises();

        expect(document.activeElement).toBe(title);
    });

    it('reports a rejected stage change in an alert region', () => {
        const wrapper = render({ errors: { status: 'That stage change is not allowed.' } });

        expect(wrapper.get('[role="alert"]').text()).toContain('not allowed');
    });

    it('renders no menu without a legal transition or without permission', () => {
        render({ transitions: { new: [] } });
        expect(trigger()).toBeNull();

        render({ canUpdate: false });
        expect(document.querySelectorAll('[aria-haspopup="menu"]')).toHaveLength(0);
    });

    it('disables the menu while a scope visit is pending', () => {
        render({ disabled: true });

        expect(trigger()!.disabled).toBe(true);
    });

    it('keeps the dashboard period and scope in the other-stage links', () => {
        const wrapper = render({
            columns: [...columns, { status: 'lost', label: 'Lost', total: 3, leads: [] }],
            variant: 'fit',
            scopeFilters: { region: 'dallas', source: 'meta' },
            rangeFrom: '2026-11-01',
            rangeTo: '2026-11-30',
        });

        const href = wrapper.findAll('a').find((link) => link.text().includes('Lost'))!;
        const query = new URL(href.attributes('href')!, 'https://example.test').searchParams;

        expect(query.get('filter[status]')).toBe('lost');
        expect(query.get('filter[region]')).toBe('dallas');
        expect(query.get('filter[source]')).toBe('meta');
        expect(query.get('filter[date_from]')).toBe('2026-11-01');
        expect(query.get('filter[date_to]')).toBe('2026-11-30');
    });

    it('names emergency and spam cards without relying on colour', () => {
        const wrapper = render({
            columns: [
                {
                    status: 'new',
                    label: 'New',
                    total: 1,
                    leads: [card({ is_emergency: true, is_spam: true })],
                },
            ],
        });

        expect(wrapper.text()).toContain('Emergency');
        expect(wrapper.text()).toContain('Spam');
    });

    it('keeps the board keyboard reachable with no structural violations', async () => {
        const wrapper = render();

        expect(wrapper.get('[aria-label="Lead pipeline board"]').attributes('tabindex')).toBe('0');
        expect(await a11yViolations(wrapper.element as HTMLElement)).toEqual([]);
    });
});
