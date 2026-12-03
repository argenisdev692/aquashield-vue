// @vitest-environment jsdom
import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@inertiajs/vue3', async () => ({
    Link: (await import('@/test/inertia')).LinkStub,
}));

import KpiRow from './KpiRow.vue';

enableAutoUnmount(afterEach);

const stats = {
    leads: { current: 24, previous: 20, series: [0, 2, 4] },
    inspections: { current: 18, previous: 18, series: [1, 2, 3] },
    won: { current: 32, previous: 28, series: [2, 4, 6] },
    appointments: { current: 27, previous: 30, series: [3, 2, 1] },
};

const props = {
    stats,
    rangeFrom: '2026-11-01',
    rangeTo: '2026-11-30',
    canViewLeads: true,
    canViewCalendar: true,
};

describe('KpiRow', () => {
    it('renders the four period metrics with their scoped destinations', () => {
        const wrapper = mount(KpiRow, {
            props: { ...props, filters: { region: 'dallas', source: 'meta' } },
        });

        for (const value of ['24', '18', '32', '27']) {
            expect(wrapper.text()).toContain(value);
        }

        const query = (label: string): URLSearchParams =>
            new URL(
                wrapper
                    .findAll('a')
                    .find((link) => link.text().includes(label))!
                    .attributes('href')!,
                'https://example.test',
            ).searchParams;

        expect(query('Won').get('filter[status]')).toBe('won');
        expect(query('Won').get('filter[converted_from]')).toBe('2026-11-01');
        expect(query('Won').get('filter[converted_to]')).toBe('2026-11-30');
        expect(query('New leads').get('filter[status]')).toBeNull();
        expect(query('New leads').get('filter[date_from]')).toBe('2026-11-01');
        expect(query('New leads').get('filter[region]')).toBe('dallas');
        expect(query('New leads').get('filter[source]')).toBe('meta');
        expect(query('Inspections').get('filter[scheduled_only]')).toBe('1');
    });

    it('does not render a destination when the viewer lacks the permission', () => {
        const wrapper = mount(KpiRow, {
            props: { ...props, canViewLeads: false, canViewCalendar: false },
        });

        expect(wrapper.find('a').exists()).toBe(false);
    });
});
