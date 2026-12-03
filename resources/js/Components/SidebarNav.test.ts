// @vitest-environment jsdom
import '@/test/observers';
import { enableAutoUnmount, mount } from '@vue/test-utils';
import { TooltipProvider } from 'reka-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import { dashboardGroups, groupedPrimaryNav, type NavGroup } from '@/lib/navigation';
import { a11yViolations } from '@/test/a11y';

vi.mock('@inertiajs/vue3', async () => ({
    Link: (await import('@/test/inertia')).LinkStub,
}));

import SidebarNav from './SidebarNav.vue';

const PERMISSIONS = [
    'VIEW_ANY_LEAD',
    'VIEW_ANY_APPOINTMENT',
    'VIEW_ANY_AVAILABILITY_EXCEPTION',
    'VIEW_COMPANY_DATA',
    'VIEW_ANY_ROLE',
    'VIEW_ANY_PERMISSION',
    'VIEW_ANY_BACKUPS',
    'VIEW_ANY_ACTIVITY_LOGS',
];

const CAPABILITIES = { manageStaff: true, manageAccess: true };

beforeEach(() => localStorage.clear());
enableAutoUnmount(afterEach);

const Harness = defineComponent({
    props: {
        groups: { type: Array as () => readonly NavGroup[], required: true },
        currentPath: { type: String, required: true },
        collapsed: Boolean,
    },
    setup: (props) => () => h(TooltipProvider, null, () => h(SidebarNav, { ...props })),
});

const render = (props: { groups: readonly NavGroup[]; currentPath: string; collapsed?: boolean }) =>
    mount(Harness, { attachTo: document.body, props });

const toggle = (wrapper: ReturnType<typeof render>, label: string) =>
    wrapper.findAll('button').find((button) => button.text() === label);

const links = (wrapper: ReturnType<typeof render>) => wrapper.findAll('a').map((a) => a.text());

describe('SidebarNav sections', () => {
    it('folds groups by default and remembers the one the user opens', async () => {
        const wrapper = render({
            groups: groupedPrimaryNav(PERMISSIONS, CAPABILITIES),
            currentPath: '/dashboard',
        });
        const organization = toggle(wrapper, 'Organization')!;

        expect(organization.attributes('aria-expanded')).toBe('false');
        expect(
            document.getElementById(organization.attributes('aria-controls') ?? ''),
        ).not.toBeNull();
        expect(links(wrapper)).not.toContain('Users');

        await organization.trigger('click');

        expect(organization.attributes('aria-expanded')).toBe('true');
        expect(links(wrapper)).toContain('Users');
        expect(JSON.parse(localStorage.getItem('aq:nav:sections') ?? '{}')).toEqual({
            Organization: true,
        });
        expect(await a11yViolations(wrapper.element as HTMLElement)).toEqual([]);

        await wrapper.setProps({ currentPath: '/leads' });

        expect(links(wrapper)).toContain('Users');
        expect(toggle(wrapper, 'Workspace')!.attributes('aria-expanded')).toBe('true');
    });

    it('keeps every destination reachable when collapsed to icons', () => {
        const wrapper = render({
            groups: dashboardGroups('/dashboard', PERMISSIONS, CAPABILITIES),
            currentPath: '/dashboard',
            collapsed: true,
        });

        expect(toggle(wrapper, 'Workspace')).toBeUndefined();
        expect(links(wrapper)).toEqual(expect.arrayContaining(['Users', 'Settings']));
    });
});
