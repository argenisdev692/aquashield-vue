// @vitest-environment jsdom
import '@/test/observers';
import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { a11yViolations } from '@/test/a11y';

vi.mock('@inertiajs/vue3', async () => ({
    Head: { render: () => null },
    Link: (await import('@/test/inertia')).LinkStub,
    useHttp: () => ({ processing: false, post: () => Promise.resolve() }),
    usePage: () => ({ url: '/', props: { cookieConsent: null } }),
}));

import Welcome from './Welcome.vue';

// jsdom has no media queries or IntersectionObserver; the page asks for both.
beforeEach(() => {
    vi.stubGlobal(
        'IntersectionObserver',
        class {
            observe() {}
            unobserve() {}
            disconnect() {}
        },
    );
    vi.stubGlobal('matchMedia', (query: string) => ({
        matches: false,
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
    }));
});
enableAutoUnmount(afterEach);

const company = {
    name: 'AquaShield Restoration USA',
    phone: '+17135876423',
} as Modules.CompanyData.Data.CompanyBrandingDto;

const render = () => mount(Welcome, { attachTo: document.body, props: { company } });

describe('Welcome', () => {
    it('renders every section with the company branding and its entry points', () => {
        const wrapper = render();

        expect(wrapper.get('h1').text()).toContain('Water wins every minute you wait.');
        expect(wrapper.text()).toContain('(713) 587-6423');
        expect(wrapper.text()).toContain('Today at AquaShield');
        expect(wrapper.text()).toContain('One shield. Every job.');
        expect(wrapper.find('a[href="/login"]').exists()).toBe(true);
        expect(wrapper.find('a[href="/dashboard#kpis"]').exists()).toBe(true);
        // Registration is not a Fortify feature here, so it must not be offered.
        expect(wrapper.find('a[href="/register"]').exists()).toBe(false);
    });

    it('opens the mobile menu and closes it with Escape, returning focus', async () => {
        const wrapper = render();
        const button = wrapper.get<HTMLButtonElement>('[aria-controls="welcome-mobile-nav"]');

        await button.trigger('click');
        expect(button.attributes('aria-expanded')).toBe('true');

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        await wrapper.vm.$nextTick();

        expect(button.attributes('aria-expanded')).toBe('false');
        expect(document.activeElement).toBe(button.element);
    });

    it('has no structural accessibility violations', async () => {
        render();

        expect(await a11yViolations(document.body)).toEqual([]);
    });
});
