// @vitest-environment jsdom
import '@/test/observers';
import { PiniaColada } from '@pinia/colada';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, describe, expect, it, vi } from 'vitest';
import DataTableKit from '@/Components/DataTable/DataTableKit.vue';

const { requestJson } = vi.hoisted(() => ({
    requestJson: vi.fn<(url: string) => Promise<unknown>>(),
}));

vi.mock('@inertiajs/vue3', async () => ({
    Link: (await import('@/test/inertia')).LinkStub,
}));

vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/http')>()),
    requestJson,
}));

import LeadsPanel from './LeadsPanel.vue';

enableAutoUnmount(afterEach);

const requestedPages = (): (string | null)[] =>
    requestJson.mock.calls.map(([url]) =>
        new URL(url, 'https://example.test').searchParams.get('page'),
    );

describe('LeadsPanel', () => {
    it('never asks a new scope for the previous page', async () => {
        requestJson.mockResolvedValue({ rows: [], total: 100 });
        const wrapper = mount(LeadsPanel, {
            props: {
                options: { statuses: [], sources: [], regions: [] },
                filters: {},
                rangeFrom: '2026-11-01',
                rangeTo: '2026-11-30',
                canView: true,
                canUpdate: true,
                enabled: true,
            },
            global: { plugins: [createPinia(), PiniaColada] },
        });
        await flushPromises();

        wrapper.findComponent(DataTableKit).vm.$emit('update:page', 3);
        await flushPromises();
        requestJson.mockClear();

        // A filter changed from the dashboard toolbar, not from this panel.
        await wrapper.setProps({ filters: { region: 'dallas' } });
        await flushPromises();

        expect(requestJson).toHaveBeenCalledTimes(1);
        expect(requestedPages()).not.toContain('3');
    });
});
