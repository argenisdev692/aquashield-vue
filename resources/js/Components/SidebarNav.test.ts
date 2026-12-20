// @vitest-environment jsdom
import '@/test/observers';
import { enableAutoUnmount, mount } from '@vue/test-utils';
import { TooltipProvider } from 'reka-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import { groupedPrimaryNav, type NavGroup } from '@/lib/navigation';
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
        badges: { type: Object as () => Record<string, number>, default: () => ({}) },
    },
    setup: (props) => () => h(TooltipProvider, null, () => h(SidebarNav, { ...props })),
});

const render = (props: {
    groups: readonly NavGroup[];
    currentPath: string;
    collapsed?: boolean;
    badges?: Record<string, number>;
}) => mount(Harness, { attachTo: document.body, props });

const toggle = (wrapper: ReturnType<typeof render>, label: string) =>
    wrapper.findAll('button').find((button) => button.text() === label);

const links = (wrapper: ReturnType<typeof render>) => wrapper.findAll('a').map((a) => a.text());

describe('SidebarNav sections', () => {
    it('folds groups by default and remembers the one the user opens', async () => {
        const wrapper = render({
            groups: groupedPrimaryNav(PERMISSIONS, CAPABILITIES),
            currentPath: '/dashboard',
        });
        const administration = toggle(wrapper, 'Administration')!;

        expect(administration.attributes('aria-expanded')).toBe('false');
        expect(
            document.getElementById(administration.attributes('aria-controls') ?? ''),
        ).not.toBeNull();
        expect(links(wrapper)).not.toContain('Users');

        await administration.trigger('click');

        expect(administration.attributes('aria-expanded')).toBe('true');
        expect(links(wrapper)).toContain('Users');
        expect(JSON.parse(localStorage.getItem('aq:nav:sections') ?? '{}')).toEqual({
            Administration: true,
        });
        expect(await a11yViolations(wrapper.element as HTMLElement)).toEqual([]);

        await wrapper.setProps({ currentPath: '/leads' });

        expect(links(wrapper)).toContain('Users');
        expect(toggle(wrapper, 'Sales')!.attributes('aria-expanded')).toBe('true');
    });

    it('starts the claims group open, for the daily work', () => {
        const wrapper = render({
            groups: groupedPrimaryNav(['VIEW_ANY_CLAIM', 'VIEW_ANY_CUSTOMER']),
            currentPath: '/dashboard',
        });

        expect(toggle(wrapper, 'Claims')!.attributes('aria-expanded')).toBe('true');
        expect(links(wrapper)).toContain('Customers');
    });

    it('keeps every destination reachable when collapsed to icons', () => {
        const wrapper = render({
            groups: groupedPrimaryNav(PERMISSIONS, CAPABILITIES),
            currentPath: '/dashboard',
            collapsed: true,
        });

        expect(toggle(wrapper, 'Sales')).toBeUndefined();
        expect(links(wrapper)).toEqual(expect.arrayContaining(['Users', 'Dashboard']));
    });
});

describe('SidebarNav unread badge', () => {
    const groups = groupedPrimaryNav(['VIEW_ANY_CONTACT_SUPPORT', 'VIEW_ANY_LEAD']);
    const inboxLink = (wrapper: ReturnType<typeof render>) =>
        wrapper.find('a[href="/contact-supports"]');

    it('announces the count on its row', async () => {
        const wrapper = render({
            groups,
            currentPath: '/contact-supports',
            badges: { '/contact-supports': 3 },
        });

        expect(inboxLink(wrapper).find('.sr-only').text()).toBe('3 unread');
        expect(await a11yViolations(wrapper.element as HTMLElement)).toEqual([]);
    });

    it('keeps the count visible on a folded section', () => {
        const wrapper = render({
            groups,
            currentPath: '/dashboard',
            badges: { '/contact-supports': 120 },
        });

        expect(inboxLink(wrapper).exists()).toBe(false);
        const sales = wrapper.findAll('button').find((b) => b.text().includes('Sales'))!;
        expect(sales.text()).toContain('99+');
        expect(sales.text()).toContain('120 unread');
    });

    it('shows nothing when there is nothing unread', () => {
        const wrapper = render({
            groups,
            currentPath: '/contact-supports',
            badges: { '/contact-supports': 0 },
        });

        expect(wrapper.text()).not.toContain('unread');
    });
});
