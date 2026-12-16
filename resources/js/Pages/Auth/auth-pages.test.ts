// @vitest-environment jsdom
import '@/test/observers';
import { router } from '@inertiajs/vue3';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';
import { a11yViolations } from '@/test/a11y';

/**
 * The Fortify screens, mounted for real: each must render inside the auth shell
 * without structural accessibility violations.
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

    it('focuses the email field and links to the e-mail code page', async () => {
        const wrapper = await render(Login, { canResetPassword: true });
        const emailInput = () => wrapper.find<HTMLInputElement>('input[name="email"]');

        expect(document.activeElement).toBe(emailInput().element);
        const link = wrapper.findAll('a').find((a) => a.text() === 'Email me a sign-in code');
        expect(link?.attributes('href')).toBe('/login/otp?reset=1');
    });

    it('shows each error once, beside its field, and focuses the first', async () => {
        const wrapper = await render(Login, { canResetPassword: false });

        await wrapper.find('form').trigger('submit');
        await flushPromises();

        expect(wrapper.text().split('Enter a valid email address')).toHaveLength(2);
        expect(wrapper.text()).not.toContain('Please fix');
        expect(document.activeElement).toBe(wrapper.find('input[name="email"]').element);
    });

    it('reports a pasted password that is too long instead of cutting it', async () => {
        const wrapper = await render(ResetPassword, { token: 'token', email: 'ada@example.com' });
        const password = wrapper.get('input[name="password"]');

        // A `maxlength` would make the browser shorten a paste without saying so.
        expect(password.attributes('maxlength')).toBeUndefined();
        await password.setValue('a'.repeat(20));
        await password.trigger('blur');
        await flushPromises();

        expect(wrapper.text()).toContain('Use at most 15 characters');
    });

    it('explains a rate limit by the form instead of opening the error page', async () => {
        const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined);
        const wrapper = await render(ForgotPassword);
        await wrapper.get('input[name="email"]').setValue('ada@example.com');
        await wrapper.get('form').trigger('submit');
        await flushPromises();

        const onHttpException = visit.mock.calls[0]![1]!.onHttpException!;
        const response = { status: 429 } as Parameters<typeof onHttpException>[0];

        expect(onHttpException(response)).toBe(false);
        await flushPromises();
        expect(wrapper.get('[data-form-alert]').text()).toContain('Too many attempts');
        visit.mockRestore();
    });

    it('explains a refused code request on the step that has no code field', async () => {
        const wrapper = await render(OtpLogin);
        const { codeForm } = wrapper.vm as unknown as {
            codeForm: { setError: (field: 'code', message: string) => void };
        };

        codeForm.setError('code', 'Request a new sign-in code first.');
        await flushPromises();

        expect(wrapper.get('[data-form-alert]').text()).toBe('Request a new sign-in code first.');
    });

    it('moves focus to the explanation on the verification page', async () => {
        const wrapper = await render(VerifyEmail, { email: 'ada@example.com' });

        expect(document.activeElement?.textContent).toContain('We sent a verification link');
        expect(document.activeElement).toBe(wrapper.get('p[tabindex="-1"]').element);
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
