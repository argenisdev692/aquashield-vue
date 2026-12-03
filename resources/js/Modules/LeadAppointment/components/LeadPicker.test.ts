// @vitest-environment jsdom
import { PiniaColada } from '@pinia/colada';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { a11yViolations } from '@/test/a11y';

const { requestJson } = vi.hoisted(() => ({
    requestJson: vi.fn<(url: string) => Promise<unknown>>(),
}));

vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/http')>()),
    requestJson,
}));

import LeadPicker from './LeadPicker.vue';

const lead = (uuid: string, name: string) => ({
    uuid,
    full_name: name,
    phone: null,
    city: 'Dallas',
    state: 'TX',
    region: 'dallas',
});

enableAutoUnmount(afterEach);
beforeEach(() => {
    vi.useFakeTimers();
    requestJson.mockReset();
    requestJson.mockResolvedValue({
        rows: [lead('lead-1', 'Ada Lovelace'), lead('lead-2', 'Grace Hopper')],
    });
});
afterEach(() => {
    vi.useRealTimers();
});

const settle = async (): Promise<void> => {
    await vi.advanceTimersByTimeAsync(300);
    await flushPromises();
};

const render = async () => {
    const wrapper = mount(LeadPicker, {
        attachTo: document.body,
        props: { value: '' },
        global: { plugins: [createPinia(), PiniaColada] },
    });
    const input = wrapper.get('input');
    await input.trigger('focus');
    await settle();

    return { wrapper, input };
};

describe('LeadPicker', () => {
    it('does not search until the field is opened', async () => {
        mount(LeadPicker, {
            props: { value: '' },
            global: { plugins: [createPinia(), PiniaColada] },
        });
        await settle();

        expect(requestJson).not.toHaveBeenCalled();
    });

    it('sends one debounced request for the final term', async () => {
        const { input } = await render();
        requestJson.mockClear();

        await input.setValue('Ad');
        await vi.advanceTimersByTimeAsync(100);
        await input.setValue('Ada');
        await settle();

        expect(requestJson).toHaveBeenCalledTimes(1);
        expect(requestJson.mock.calls[0]![0]).toContain('search=Ada');
    });

    it('selects with the arrow keys and Enter, keeping focus in the input', async () => {
        const { wrapper, input } = await render();

        await input.trigger('keydown', { key: 'ArrowDown' });
        await input.trigger('keydown', { key: 'ArrowDown' });

        expect(input.attributes('aria-activedescendant')).toMatch(/option-1$/);

        await input.trigger('keydown', { key: 'Enter' });

        expect(wrapper.emitted('select')?.[0]?.[0]).toMatchObject({ uuid: 'lead-2' });
        expect(input.attributes('aria-expanded')).toBe('false');
    });

    it('consumes Escape only while the list is open', async () => {
        const { input } = await render();
        const outside = vi.fn<() => void>();
        document.body.addEventListener('keydown', outside);

        await input.trigger('keydown', { key: 'Escape' });
        expect(outside).not.toHaveBeenCalled();

        await input.trigger('keydown', { key: 'Escape' });
        expect(outside).toHaveBeenCalledTimes(1);

        document.body.removeEventListener('keydown', outside);
    });

    it('reports a failed search as an alert', async () => {
        requestJson.mockRejectedValue(new Error('offline'));
        const { wrapper } = await render();

        expect(wrapper.get('[role="alert"]').text()).toContain('could not be loaded');
    });

    it('exposes a valid combobox structure', async () => {
        const { wrapper } = await render();
        vi.useRealTimers();

        expect(await a11yViolations(wrapper.element as HTMLElement)).toEqual([]);
    });
});
