// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { a11yViolations } from '@/test/a11y';

vi.mock('@inertiajs/vue3', async () => ({
    Link: (await import('@/test/inertia')).LinkStub,
}));

import KpiCard from './KpiCard.vue';

describe('KpiCard', () => {
    it('makes the whole metric a link when a destination exists', async () => {
        const wrapper = mount(KpiCard, {
            attachTo: document.body,
            props: {
                label: 'Won',
                value: 4,
                delta: '+2 vs. last month',
                trend: 'up',
                href: '/leads?filter%5Bstatus%5D=won',
            },
        });

        expect(wrapper.find('a').attributes('href')).toBe('/leads?filter%5Bstatus%5D=won');
        expect(wrapper.text()).toContain('+2 vs. last month');
        expect(await a11yViolations(wrapper.element as HTMLElement)).toEqual([]);
        wrapper.unmount();
    });

    it('stays informational without a destination', () => {
        const wrapper = mount(KpiCard, { props: { label: 'Won', value: 0 } });

        expect(wrapper.find('a').exists()).toBe(false);
    });

    it('summarises the daily series, and draws nothing for one day', () => {
        const series = mount(KpiCard, { props: { label: 'Won', value: 4, series: [0, 1, 3, 2] } });
        const single = mount(KpiCard, { props: { label: 'Won', value: 0, series: [0] } });

        expect(series.find('[role="img"]').attributes('aria-label')).toBe(
            'Daily trend over 4 days, peak 3',
        );
        expect(single.find('[role="img"]').exists()).toBe(false);
    });
});
