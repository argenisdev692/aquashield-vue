// @vitest-environment jsdom
import '@/test/observers';
import { enableAutoUnmount, mount } from '@vue/test-utils';
import { TooltipProvider } from 'reka-ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import { a11yViolations } from '@/test/a11y';

const { logout, location } = vi.hoisted(() => ({
    logout: vi.fn<() => void>(),
    location: { url: '/dashboard' },
}));

vi.mock('@inertiajs/vue3', async () => ({
    Link: (await import('@/test/inertia')).LinkStub,
    usePage: () => ({
        url: location.url,
        props: { user: { name: 'Ada Lovelace', email: 'ada@example.com' } },
    }),
}));
vi.mock('@/lib/auth', () => ({ useLogout: () => logout }));

import SidebarAccountFooter from './SidebarAccountFooter.vue';

enableAutoUnmount(afterEach);
beforeEach(() => {
    logout.mockClear();
    location.url = '/dashboard';
});

const render = (collapsed: boolean) =>
    mount(
        defineComponent({
            setup: () => () =>
                h(TooltipProvider, null, () => h(SidebarAccountFooter, { collapsed })),
        }),
        { attachTo: document.body },
    );

describe('SidebarAccountFooter', () => {
    it.each([false, true])(
        'links to settings and offers sign out beside it (collapsed: %s)',
        async (collapsed) => {
            const wrapper = render(collapsed);

            expect(wrapper.find('a').attributes('href')).toBe('/settings/profile');
            await wrapper.get('button[aria-label="Sign out"]').trigger('click', { detail: 1 });

            expect(logout).toHaveBeenCalledTimes(1);
            expect(await a11yViolations(wrapper.element as HTMLElement)).toEqual([]);
        },
    );

    it('marks itself as the current page on settings only', () => {
        expect(render(false).find('a').attributes('aria-current')).toBeUndefined();

        location.url = '/settings/profile?tab=security';

        expect(render(true).find('a').attributes('aria-current')).toBe('page');
    });

    it('ignores the second click of a double click', async () => {
        const button = render(false).get('button[aria-label="Sign out"]');

        await button.trigger('click', { detail: 1 });
        await button.trigger('click', { detail: 2 });

        expect(logout).toHaveBeenCalledTimes(1);
    });
});
