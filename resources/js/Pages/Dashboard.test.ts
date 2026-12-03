// @vitest-environment jsdom
import '@/test/observers';
import { PiniaColada } from '@pinia/colada';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { a11yViolations } from '@/test/a11y';

const { requestJson, visit } = vi.hoisted(() => ({
    requestJson: vi.fn<(url: string) => Promise<unknown>>(),
    visit: vi.fn<(url: string) => void>(),
}));

vi.mock('@inertiajs/vue3', async () => ({
    Head: { render: () => null },
    Link: (await import('@/test/inertia')).LinkStub,
    router: { visit, post: () => undefined, reload: () => undefined, on: () => () => undefined },
    usePage: () => ({ url: '/dashboard', props: { flash: {}, authPermissions: [] } }),
}));

vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/http')>()),
    requestJson,
}));

import Dashboard from './Dashboard.vue';

const metric = { current: 1, previous: 0, series: [0, 1] };
const row = {
    uuid: 'lead-1',
    full_name: 'Ada Lovelace',
    first_name: 'Ada',
    last_name: 'Lovelace',
    email: null,
    phone: null,
    city: 'Dallas',
    state: 'TX',
    region: 'dallas',
    source: 'website',
    status: 'new',
    owner_name: null,
    is_emergency: false,
    is_spam: false,
    last_contacted_at: null,
    inspection_at: null,
    created_at: '2026-11-01T12:00:00+00:00',
    deleted_at: null,
};

const props = {
    columns: [{ status: 'new', label: 'New', total: 1, leads: [row] }],
    transitions: { new: ['contacted'] },
    stats: { leads: metric, inspections: metric, won: metric, appointments: metric },
    canCreate: true,
    canUpdate: true,
    canViewLeads: true,
    canScheduleAppointment: true,
    canViewCalendar: true,
    canViewAppointment: true,
    canViewLead: true,
    options: { kinds: [], regions: [], statuses: [], sources: [] },
    leadOptions: { regions: [], owners: [] },
    googleMapsApiKey: '',
    defaultDuration: 60,
    defaultTimezone: 'America/Chicago',
    range: 'last_30_days',
    rangeOptions: [{ value: 'last_30_days', label: 'Last 30 days' }],
    rangeFrom: '2026-11-03',
    rangeTo: '2026-12-02',
};

enableAutoUnmount(afterEach);
beforeEach(() => {
    requestJson.mockReset();
    requestJson.mockResolvedValue({ rows: [row], total: 1 });
});

const render = async (overrides: Partial<typeof props> = {}) => {
    const wrapper = mount(Dashboard, {
        attachTo: document.body,
        props: { ...props, ...overrides },
        global: { plugins: [createPinia(), PiniaColada] },
    });
    await flushPromises();

    return wrapper;
};

const button = (wrapper: Awaited<ReturnType<typeof render>>, label: string) =>
    wrapper.findAll('button').find((candidate) => candidate.text() === label)!;

describe('Dashboard', () => {
    it('opens on the board and fetches nothing for the hidden views', async () => {
        const wrapper = await render();

        expect(wrapper.get('h1').text()).toBe('Dashboard');
        expect(wrapper.text()).toContain('Ada Lovelace');
        expect(wrapper.text()).toContain('1 lead across 1 stage');
        expect(requestJson).not.toHaveBeenCalled();
    });

    it('fetches the table for the selected period only once it is opened', async () => {
        const wrapper = await render();

        await button(wrapper, 'Table').trigger('click');
        await vi.dynamicImportSettled();
        await flushPromises();

        const url = new URL(requestJson.mock.calls[0]![0], 'https://example.test');

        expect(url.pathname).toBe('/leads');
        expect(url.searchParams.get('filter[date_from]')).toBe('2026-11-03');
        expect(wrapper.text()).toContain('All leads');
    });

    it('opens the lead drawer from a card', async () => {
        const wrapper = await render();

        await button(wrapper, 'Ada Lovelace').trigger('click');
        await flushPromises();

        expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Schedule visit');
    });

    it('explains an empty period and a role without any view', async () => {
        const empty = await render({
            columns: [{ status: 'new', label: 'New', total: 0, leads: [] }],
        });
        expect(empty.text()).toContain('No leads in this period');

        const none = await render({ canViewLeads: false, canViewCalendar: false });
        expect(none.text()).toContain('Pipeline unavailable');
    });

    it('keeps the background wave out of the accessibility tree and out of the way', async () => {
        const wrapper = await render();
        const wave = wrapper.get('[data-wave]');

        expect(wave.attributes('aria-hidden')).toBe('true');
        expect(wave.classes()).toContain('pointer-events-none');
    });

    it('has no structural accessibility violations', async () => {
        await render();

        expect(await a11yViolations(document.body)).toEqual([]);
    });
});
