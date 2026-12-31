// @vitest-environment jsdom
import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { a11yViolations } from '@/test/a11y';

const { pageProps } = vi.hoisted(() => ({
    pageProps: {
        authPermissions: [] as string[],
        canManageStaff: false,
        canManageAccess: false,
        user: null as { first_name: string } | null,
        passkeyPrompt: false,
    },
}));

vi.mock('@inertiajs/vue3', async () => ({
    Head: { render: () => null },
    Link: (await import('@/test/inertia')).LinkStub,
    router: { visit: () => undefined, on: () => () => undefined },
    usePage: () => ({ url: '/dashboard', props: pageProps }),
}));

import Home from './Home.vue';

enableAutoUnmount(afterEach);
beforeEach(() => {
    Object.assign(pageProps, {
        authPermissions: [],
        canManageStaff: false,
        canManageAccess: false,
        user: null,
        passkeyPrompt: false,
    });
});

const render = () => mount(Home, { attachTo: document.body });

const hrefs = (wrapper: ReturnType<typeof render>) =>
    wrapper.findAll('a').map((link) => link.attributes('href'));

describe('generic home', () => {
    it('links only the modules the account may open', async () => {
        pageProps.authPermissions = ['VIEW_ANY_CLAIM'];
        pageProps.user = { first_name: 'Ada' };

        const wrapper = render();

        expect(hrefs(wrapper)).toEqual(['/claims', '/settings/profile']);
        expect(wrapper.get('h1').text()).toBe('Dashboard');
        expect(wrapper.text()).toContain('Welcome, Ada.');
        expect(wrapper.text()).not.toContain('No modules yet');
        expect(await a11yViolations(document.body)).toEqual([]);
    });

    it('offers the staff screen on a capability, not a permission', () => {
        pageProps.canManageStaff = true;

        expect(hrefs(render())).toEqual(['/users', '/settings/profile']);
    });

    it('says so when the account has no module, and still offers its settings', async () => {
        const wrapper = render();

        expect(wrapper.text()).toContain('No modules yet');
        expect(hrefs(wrapper)).toEqual(['/settings/profile']);
        expect(await a11yViolations(document.body)).toEqual([]);
    });

    it('offers a passkey only while the server says it is due', () => {
        expect(render().text()).not.toContain('Add a passkey');

        pageProps.passkeyPrompt = true;

        expect(render().text()).toContain('Add a passkey');
    });
});
