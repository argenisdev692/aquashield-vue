// @vitest-environment jsdom
import '@/test/observers';
import { DOMWrapper, enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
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
    document.body.innerHTML = '';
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

const dialog = (): HTMLElement | null => document.body.querySelector('[role="dialog"]');

const dialogButton = (label: string): DOMWrapper<Element> => {
    const found = [...(dialog()?.querySelectorAll('button') ?? [])].find(
        (button) => button.textContent?.trim() === label,
    );

    if (found === undefined) {
        throw new Error(`No "${label}" button in the dialog`);
    }

    return new DOMWrapper(found);
};

describe('SidebarAccountFooter', () => {
    it.each([false, true])(
        'links to settings and offers sign out beside it (collapsed: %s)',
        async (collapsed) => {
            const wrapper = render(collapsed);

            expect(wrapper.find('a').attributes('href')).toBe('/settings/profile');
            expect(await a11yViolations(wrapper.element as HTMLElement)).toEqual([]);
            await wrapper.get('button[aria-label="Sign out"]').trigger('click');
            await flushPromises();

            // Asked first: one click alone does not end the session.
            expect(dialog()?.textContent).toContain('Sign out?');
            expect(logout).not.toHaveBeenCalled();

            await dialogButton('Sign out').trigger('click');

            expect(logout).toHaveBeenCalledTimes(1);
        },
    );

    it('marks itself as the current page on settings only', () => {
        expect(render(false).find('a').attributes('aria-current')).toBeUndefined();

        location.url = '/settings/profile?tab=security';

        expect(render(true).find('a').attributes('aria-current')).toBe('page');
    });

    it('stays signed in when the question is dismissed', async () => {
        const wrapper = render(false);
        await wrapper.get('button[aria-label="Sign out"]').trigger('click');
        await flushPromises();

        await dialogButton('Cancel').trigger('click');
        await flushPromises();

        expect(logout).not.toHaveBeenCalled();
        expect(dialog()).toBeNull();
    });

    it('signs out once when the confirm button is clicked twice', async () => {
        const wrapper = render(false);
        await wrapper.get('button[aria-label="Sign out"]').trigger('click');
        await flushPromises();
        const confirm = dialogButton('Sign out');

        await confirm.trigger('click');
        await confirm.trigger('click');

        expect(logout).toHaveBeenCalledTimes(1);
    });
});
