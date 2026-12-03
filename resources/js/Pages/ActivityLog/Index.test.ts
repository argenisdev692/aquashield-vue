// @vitest-environment jsdom
import '@/test/observers';
import { PiniaColada } from '@pinia/colada';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { a11yViolations } from '@/test/a11y';

/**
 * The audit surface end to end: table kit, URL controller and saved views run
 * for real; only the Inertia transport and the saved-views endpoint are stubbed.
 */
const { visit } = vi.hoisted(() => ({ visit: vi.fn<(url: string) => void>() }));

vi.mock('@inertiajs/vue3', async () => ({
    Head: { render: () => null },
    Link: (await import('@/test/inertia')).LinkStub,
    router: { visit, on: () => () => undefined, reload: () => undefined },
    usePage: () => ({ url: '/activity', props: { flash: {} } }),
}));

vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/http')>()),
    requestJson: vi.fn<() => Promise<unknown>>(() => Promise.resolve({ views: [] })),
}));

import ActivityLogIndex from './Index.vue';

enableAutoUnmount(afterEach);

const row = {
    uuid: '0192f0c0-0000-7000-8000-000000000001',
    log_name: 'backups',
    event: 'backup.quarantined',
    description: 'Quarantined a dump after a failed restore.',
    causer_name: 'Ada Lovelace',
    subject_type: 'Backup',
    properties: {},
    created_at: '2026-11-26T10:00:00+00:00',
};

const render = async (props: { canView?: boolean; canExport?: boolean } = {}) => {
    const wrapper = mount(ActivityLogIndex, {
        attachTo: document.body,
        props: { rows: [row], total: 1, canView: true, canExport: true, ...props },
        global: { plugins: [createPinia(), PiniaColada] },
    });
    await flushPromises();

    return wrapper;
};

const labels = (wrapper: Awaited<ReturnType<typeof render>>) =>
    wrapper.findAll('button').map((button) => button.attributes('aria-label') ?? button.text());

describe('ActivityLog/Index', () => {
    it('renders the recorded event and offers the detail action', async () => {
        const wrapper = await render();

        expect(wrapper.text()).toContain('Recorded events');
        expect(wrapper.text()).toContain('backup.quarantined');
        expect(labels(wrapper)).toContain('View entry backup.quarantined');
    });

    it('hides export and view without those capabilities', async () => {
        const wrapper = await render({ canView: false, canExport: false });

        expect(labels(wrapper).join('|')).not.toMatch(/Export|View entry/);
    });

    it('sorts through the URL, not in the browser', async () => {
        const wrapper = await render();

        await wrapper.find('th button').trigger('click');

        expect(visit).toHaveBeenCalledWith('/activity?per_page=15&sort=event', expect.anything());
    });

    it('has no structural accessibility violations', async () => {
        const wrapper = await render();

        expect(await a11yViolations(wrapper.element.parentElement!)).toEqual([]);
    }, 15_000);
});
