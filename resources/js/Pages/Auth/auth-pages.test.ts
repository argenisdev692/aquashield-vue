// @vitest-environment jsdom
import '@/test/observers';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';
import { a11yViolations } from '@/test/a11y';

/**
 * The Fortify screens, mounted for real: each must render inside the auth shell
 * without structural accessibility violations, and the sign-in card must move
 * focus when it changes step.
 */
vi.mock('@inertiajs/vue3', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@inertiajs/vue3')>()),
    Head: { render: () => null },
    Link: (await import('@/test/inertia')).LinkStub,
    usePage: () => ({ url: '/login', props: { cookieConsent: null, authIdle: null } }),
}));

vi.mock('@/lib/auth', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/auth')>()),
    useLogout: () => () => undefined,
}));

import ConfirmPassword from './ConfirmPassword.vue';
import ForgotPassword from './ForgotPassword.vue';
import Login from './Login.vue';
import OtpLogin from './OtpLogin.vue';
import ResetPassword from './ResetPassword.vue';
import TwoFactorChallenge from './TwoFactorChallenge.vue';
import VerifyEmail from './VerifyEmail.vue';

enableAutoUnmount(afterEach);

const render = async (page: Component, props: Record<string, unknown> = {}) => {
    const wrapper = mount(page, { attachTo: document.body, props });
    await flushPromises();

    return wrapper;
};

const click = async (wrapper: Awaited<ReturnType<typeof render>>, label: string) => {
    await wrapper
        .findAll('button')
        .find((button) => button.text() === label)!
        .trigger('click');
    await flushPromises();
};

const pages: [string, Component, Record<string, unknown>][] = [
    ['Login', Login, { canResetPassword: true }],
    ['ForgotPassword', ForgotPassword, { status: 'Sent.' }],
    ['ResetPassword', ResetPassword, { token: 'token', email: 'ada@example.com' }],
    ['VerifyEmail', VerifyEmail, { email: 'ada@example.com' }],
    ['ConfirmPassword', ConfirmPassword, {}],
    ['TwoFactorChallenge', TwoFactorChallenge, {}],
    ['OtpLogin (email step)', OtpLogin, {}],
    ['OtpLogin (code step)', OtpLogin, { email: 'ada@example.com' }],
];

describe('auth pages', () => {
    it.each(pages)(
        '%s renders without structural violations',
        async (_name, page, props) => {
            const wrapper = await render(page, props);

            expect(wrapper.find('h1').exists()).toBe(true);
            expect(await a11yViolations(wrapper.element as HTMLElement)).toEqual([]);
        },
        15_000,
    );

    it('focuses the first field and keeps the address across sign-in steps', async () => {
        const wrapper = await render(Login, { canResetPassword: true });
        const emailInput = () => wrapper.find<HTMLInputElement>('input[name="email"]');

        expect(document.activeElement).toBe(emailInput().element);
        await emailInput().setValue('ada@example.com');
        await click(wrapper, 'Sign-in options');
        await click(wrapper, 'Email me a sign-in code');

        expect(wrapper.find('h1').text()).toBe('Sign in with an email code');
        expect(emailInput().element.value).toBe('ada@example.com');
        expect(document.activeElement).toBe(emailInput().element);
    });

    it('shows each error once, beside its field, and focuses the first', async () => {
        const wrapper = await render(Login, { canResetPassword: false });

        await wrapper.find('form').trigger('submit');
        await flushPromises();

        expect(wrapper.text().split('Enter a valid email address')).toHaveLength(2);
        expect(wrapper.text()).not.toContain('Please fix');
        expect(document.activeElement).toBe(wrapper.find('input[name="email"]').element);
    });

    it('says refused credentials once, above the form', async () => {
        const wrapper = await render(Login, { canResetPassword: false });
        const { loginForm } = wrapper.vm as unknown as {
            loginForm: { setError: (field: 'email', message: string) => void };
        };

        loginForm.setError('email', 'These credentials do not match our records.');
        await flushPromises();

        expect(wrapper.text().split('These credentials do not match')).toHaveLength(2);
        expect(wrapper.find('[data-form-alert]').exists()).toBe(true);
        expect(wrapper.find('input[name="email"]').attributes('aria-invalid')).toBeUndefined();
    });
});
