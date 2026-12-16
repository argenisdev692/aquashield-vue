// @vitest-environment jsdom
import '@/test/observers';
import { router } from '@inertiajs/vue3';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Passkey autofill must stay available after an attempt that did not sign in. */
const passkey = vi.hoisted(() => ({
    startAutofill: vi.fn<() => Promise<null>>(),
    signIn: vi.fn<() => Promise<null>>(),
    cancelAutofill: vi.fn<() => void>(),
}));

vi.mock('@/Modules/Auth/composables/usePasskeyLogin', async () => {
    const { shallowRef } = await import('vue');

    return {
        usePasskeyLogin: () => ({
            authenticating: shallowRef(false),
            error: shallowRef(null),
            ...passkey,
        }),
    };
});
vi.mock('@inertiajs/vue3', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@inertiajs/vue3')>()),
    Head: { render: () => null },
    Link: (await import('@/test/inertia')).LinkStub,
    usePage: () => ({ url: '/login', props: { cookieConsent: null, authIdle: null } }),
}));

import Login from './Login.vue';

enableAutoUnmount(afterEach);

beforeEach(() => {
    passkey.startAutofill.mockReset().mockResolvedValue(null);
    passkey.signIn.mockReset().mockResolvedValue(null);
    passkey.cancelAutofill.mockReset();
});

const render = async () => {
    const wrapper = mount(Login, { attachTo: document.body, props: { canResetPassword: true } });
    await flushPromises();

    return wrapper;
};

describe('Login passkey autofill', () => {
    it('is armed on arrival and again after a dismissed passkey prompt', async () => {
        const wrapper = await render();
        expect(passkey.startAutofill).toHaveBeenCalledTimes(1);

        await wrapper
            .findAll('button')
            .find((button) => button.text() === 'Sign in with a passkey')!
            .trigger('click');
        await flushPromises();

        expect(passkey.startAutofill).toHaveBeenCalledTimes(2);
    });

    it('is armed again after a refused password', async () => {
        const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined);
        const wrapper = await render();
        await wrapper.get('input[name="email"]').setValue('ada@example.com');
        await wrapper.get('input[name="password"]').setValue('wrong-pass');
        await wrapper.get('form').trigger('submit');
        await flushPromises();
        expect(passkey.cancelAutofill).toHaveBeenCalledTimes(1);

        const options = visit.mock.calls[0]![1]!;
        options.onFinish!({} as Parameters<NonNullable<typeof options.onFinish>>[0]);
        await flushPromises();

        expect(passkey.startAutofill).toHaveBeenCalledTimes(2);
        visit.mockRestore();
    });

    it('stays armed when the form is stopped by validation', async () => {
        const wrapper = await render();

        await wrapper.get('form').trigger('submit');
        await flushPromises();

        expect(passkey.cancelAutofill).not.toHaveBeenCalled();
    });
});
