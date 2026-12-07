// @vitest-environment jsdom
import '@/test/observers';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseAmount } from '@/lib/currency';
import { a11yViolations } from '@/test/a11y';
import CurrencyField from './CurrencyField.vue';
import DatePickerField from './DatePickerField.vue';
import DropzoneField from './DropzoneField.vue';
import ImagesDropzone from './ImagesDropzone.vue';
import SortableList from './SortableList.vue';

enableAutoUnmount(afterEach);

beforeEach(() => {
    document.body.innerHTML = '';
    URL.createObjectURL = vi.fn<(blob: Blob) => string>((blob) => `blob:${(blob as File).name}`);
    URL.revokeObjectURL = vi.fn<(url: string) => void>();
});

const image = (name: string): File => new File([name], name, { type: 'image/png' });

const choose = async (input: Element, files: File[]): Promise<void> => {
    Object.defineProperty(input, 'files', { value: files, configurable: true });
    input.dispatchEvent(new Event('change'));
    await flushPromises();
};

describe('parseAmount', () => {
    it.each([
        ['19.99', '.', 19.99],
        ['1,234.56', '.', 1234.56],
        ['1.234,56', ',', 1234.56],
        ['19,999', '.', 19999],
        ['19.999', ',', 19999],
        ['19,99', '.', 19.99],
        ['', '.', null],
        ['-5', '.', 0],
    ])('reads %s with a %s decimal separator', (raw, separator, expected) => {
        expect(parseAmount(raw, separator)).toBe(expected);
    });
});

describe('CurrencyField', () => {
    it('shows a formatted value, emits cents and clamps on blur', async () => {
        const wrapper = mount(CurrencyField, {
            props: { label: 'Amount', name: 'amount', modelValue: 199_900, max: 500_000 },
        });
        const input = wrapper.get<HTMLInputElement>('input');

        expect(input.element.value).toBe('1,999.00');
        await input.trigger('focus');
        expect(input.element.value).toBe('1999');
        await input.setValue('19.99');
        expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([1999]);

        await input.setValue('9000');
        await input.trigger('blur');
        expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([500_000]);
    });
});

describe('DatePickerField', () => {
    it('shows the date without shifting it and clears to null', async () => {
        const wrapper = mount(DatePickerField, {
            attachTo: document.body,
            props: { label: 'Close date', name: 'close_date', modelValue: '2026-03-01' },
        });

        expect(wrapper.text()).toContain('March 1, 2026');
        await wrapper.get('button[aria-label="Clear date"]').trigger('click');

        expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([null]);
        expect(await a11yViolations(document.body)).toEqual([]);
    });

    it('emits ISO when a day is picked in the calendar', async () => {
        const wrapper = mount(DatePickerField, {
            attachTo: document.body,
            props: { label: 'Close date', name: 'close_date', modelValue: '2026-03-01' },
        });

        await wrapper.get('button[name="close_date"]').trigger('click');
        await flushPromises();
        const day = [...document.body.querySelectorAll<HTMLElement>('[role="button"]')].find(
            (element) => element.getAttribute('data-value') === '2026-03-15',
        );
        day!.click();
        await flushPromises();

        expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['2026-03-15']);
    });

    it('does not let a day before min be picked', async () => {
        const wrapper = mount(DatePickerField, {
            attachTo: document.body,
            props: {
                label: 'Visit date',
                name: 'visit_date',
                modelValue: '2026-12-12',
                min: '2026-12-10',
            },
        });

        await wrapper.get('button[name="visit_date"]').trigger('click');
        await flushPromises();
        const day = (iso: string): HTMLElement | undefined =>
            [...document.body.querySelectorAll<HTMLElement>('[role="button"]')].find(
                (element) => element.getAttribute('data-value') === iso,
            );

        expect(day('2026-12-09')?.getAttribute('aria-disabled')).toBe('true');
        expect(day('2026-12-10')?.getAttribute('aria-disabled')).not.toBe('true');

        day('2026-12-09')?.click();
        await flushPromises();

        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });
});

describe('DropzoneField', () => {
    it('emits accepted files and explains a rejected one', async () => {
        const wrapper = mount(DropzoneField, { props: { label: 'Photo', accept: 'image/*' } });
        const input = wrapper.get('input').element;

        await choose(input, [new File(['x'], 'notes.txt', { type: 'text/plain' })]);
        expect(wrapper.emitted('files')).toBeUndefined();
        expect(wrapper.text()).toContain('notes.txt is not an accepted file type.');

        await choose(input, [image('a.png')]);
        expect(wrapper.emitted('files')).toHaveLength(1);
    });
});

describe('ImagesDropzone', () => {
    it('reorders with the arrow buttons and respects the file limit', async () => {
        const first = image('a.png');
        const second = image('b.png');
        const wrapper = mount(ImagesDropzone, {
            props: { label: 'Gallery', name: 'gallery', files: [first, second], maxFiles: 2 },
        });

        await wrapper.get('button[aria-label="Move b.png left"]').trigger('click');

        expect(wrapper.emitted('update:files')?.[0]).toEqual([[second, first]]);
        expect(wrapper.get<HTMLInputElement>('input').element.disabled).toBe(true);
    });
});

describe('SortableList', () => {
    it('moves an item from the keyboard and keeps focus on its grip', async () => {
        const items = [{ id: 1 }, { id: 2 }, { id: 3 }];
        const wrapper = mount(SortableList, {
            attachTo: document.body,
            props: {
                items,
                'onUpdate:items': (next: unknown) =>
                    void wrapper.setProps({ items: next as typeof items }),
            },
        });
        const grip = wrapper.get<HTMLButtonElement>('button[aria-label="Reorder Item 1"]').element;

        grip.focus();
        grip.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
        await flushPromises();

        expect(wrapper.props('items')).toEqual([{ id: 2 }, { id: 3 }, { id: 1 }]);
        expect(document.activeElement).toBe(grip);
    });

    it('moves a grid item with the arrow keys and renders the actions slot', async () => {
        const items = [{ id: 1 }, { id: 2 }, { id: 3 }];
        const wrapper = mount(SortableList, {
            attachTo: document.body,
            props: {
                items,
                layout: 'grid',
                'onUpdate:items': (next: unknown) =>
                    void wrapper.setProps({ items: next as typeof items }),
            },
            slots: { actions: '<button type="button">Extra</button>' },
        });

        await wrapper
            .get('button[aria-label="Reorder Item 1"]')
            .trigger('keydown', { key: 'ArrowRight' });
        await flushPromises();

        expect(wrapper.props('items')).toEqual([{ id: 2 }, { id: 1 }, { id: 3 }]);
        expect(
            wrapper.findAll('button').filter((button) => button.text() === 'Extra'),
        ).toHaveLength(3);
        expect(wrapper.find('button[aria-label="Move Item 2 earlier"]').exists()).toBe(true);
    });
});
