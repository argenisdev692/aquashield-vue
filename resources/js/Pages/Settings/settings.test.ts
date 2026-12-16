// @vitest-environment jsdom
import { HttpRequestError } from '@/lib/http';
import '@/test/observers';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AvatarCropperField from '@/Components/Forms/AvatarCropperField.vue';
import { a11yViolations } from '@/test/a11y';

const { requestJson, put } = vi.hoisted(() => ({
    requestJson: vi.fn<(url: string, options?: { method?: string }) => Promise<unknown>>(),
    put: vi.fn<(url: string, data: Record<string, unknown>) => void>(),
}));

vi.mock('@inertiajs/vue3', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@inertiajs/vue3')>();
    const { reactive } = await import('vue');

    // Inertia's form, with `put` recording the transformed payload.
    const useForm = (initial: Record<string, unknown>) => {
        let transform = (data: Record<string, unknown>) => data;
        const keys = Object.keys(initial);
        const data = () => Object.fromEntries(keys.map((key) => [key, form[key]]));
        const form: Record<string, unknown> = reactive({
            ...initial,
            errors: {},
            processing: false,
            isDirty: false,
            data,
            reset: () => undefined,
            defaults: () => undefined,
            clearErrors: () => undefined,
            setError: () => undefined,
            transform: (callback: typeof transform) => {
                transform = callback;

                return form;
            },
            put: (url: string) => put(url, transform(data())),
        });

        return form;
    };

    return {
        ...actual,
        useForm,
        Head: { render: () => null },
        Link: (await import('@/test/inertia')).LinkStub,
        router: { reload: () => undefined, visit: () => undefined, on: () => () => undefined },
        usePage: () => ({ url: '/settings/profile', props: { flash: {} } }),
    };
});

vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/http')>()),
    requestJson,
}));

import { PasswordConfirmationRequiredError } from '@/lib/http';
import ConfirmPasswordDialog from './components/ConfirmPasswordDialog.vue';
import PasskeySection from './components/PasskeySection.vue';
import Profile from './Profile.vue';

enableAutoUnmount(afterEach);
beforeEach(() => {
    requestJson.mockReset();
    put.mockReset();
    window.location.hash = '';
});

const user = {
    uuid: 'user-1',
    terms_and_conditions: true,
    two_factor_enabled: false,
    permissions: [],
    name: 'Ada Lovelace',
    first_name: 'Ada',
    last_name: 'Lovelace',
    username: 'ada',
    email: 'ada@gmail.com',
    email_verified: true,
    phone: '+12145550100',
    date_of_birth: null,
    gender: null,
    address: '',
    address_2: null,
    zip_code: null,
    city: null,
    state: null,
    country: null,
    latitude: null,
    longitude: null,
    profile_photo_url: '/img/logo-mark.webp',
};
const props = {
    user,
    googleMapsApiKey: '',
    twoFactorEnabled: false,
    twoFactorConfirmed: false,
    passkeys: [],
    passkeysCount: 0,
};

const render = async () => {
    const wrapper = mount(Profile, { attachTo: document.body, props });
    await flushPromises();

    return wrapper;
};

const byText = (text: string): HTMLButtonElement =>
    [...document.querySelectorAll('button')].find((button) => button.textContent?.trim() === text)!;

describe('Settings/Profile', () => {
    it('opens the tab named in the URL hash', async () => {
        window.location.hash = '#security';
        const wrapper = await render();

        expect(wrapper.get('[role="tab"][aria-selected="true"]').text()).toBe('Security');
        expect(wrapper.text()).toContain('Two-factor authentication');
    });

    it('does not mount the security panels until their tab is open', async () => {
        const wrapper = await render();

        expect(wrapper.text()).not.toContain('Enable two-factor authentication');
        expect(requestJson).not.toHaveBeenCalled();
    });

    it('saves the address with the stored identity, never the draft one', async () => {
        const wrapper = await render();

        await wrapper.get('input[name="first_name"]').setValue('Draft');
        await wrapper.get('input[name="city"]').setValue('Dallas');
        await wrapper.get('input[name="city"]').element.closest('form')!.requestSubmit();
        await flushPromises();

        expect(put).toHaveBeenCalledTimes(1);
        expect(put.mock.calls[0]![1]).toMatchObject({ first_name: 'Ada', city: 'Dallas' });
    });

    it('has no structural accessibility violations', async () => {
        await render();

        expect(await a11yViolations(document.body)).toEqual([]);
    });
});

describe('two-factor setup', () => {
    it('offers the setup key as text to someone who cannot scan', async () => {
        requestJson.mockImplementation((url) =>
            Promise.resolve(
                url === '/user/two-factor-secret-key'
                    ? { secretKey: 'JBSWY3DPEHPK3PXP' }
                    : { svg: '<svg></svg>' },
            ),
        );
        window.location.hash = '#security';
        mount(Profile, { attachTo: document.body, props: { ...props, twoFactorEnabled: true } });
        await flushPromises();

        byText('Can’t scan? Show setup key').click();
        await flushPromises();

        expect(document.body.textContent).toContain('JBSWY3DPEHPK3PXP');
        expect(await a11yViolations(document.body)).toEqual([]);
    });
});

describe('profile photo removal', () => {
    it('announces the removal of a saved photo, which the model alone cannot', async () => {
        const wrapper = mount(AvatarCropperField, {
            props: { label: 'Photo', name: 'photo', modelValue: null, currentUrl: '/photo.webp' },
        });

        await wrapper
            .findAll('button')
            .find((button) => button.text() === 'Remove')!
            .trigger('click');

        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        expect(wrapper.emitted('remove')).toHaveLength(1);
    });
});

describe('ConfirmPasswordDialog', () => {
    const open = async (confirmPassword: (password: string) => Promise<void>) => {
        const wrapper = mount(ConfirmPasswordDialog, {
            attachTo: document.body,
            props: { open: true, confirmPassword },
        });
        await flushPromises();

        const input = document.querySelector<HTMLInputElement>('input[name="password"]')!;
        input.value = 'secret-123';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await flushPromises();

        return wrapper;
    };

    const send = async (): Promise<void> => {
        document.querySelector('form')!.requestSubmit();
        await flushPromises();
    };

    it('keeps Cancel and Confirm at the same action height', async () => {
        await open(() => Promise.resolve());

        for (const label of ['Cancel', 'Confirm password']) {
            expect(byText(label).className).toContain('h-11');
            expect(byText(label).className).toContain('min-w-28');
        }
    });

    it('reports confirmation before closing, so the parked action survives', async () => {
        const wrapper = await open(() => Promise.resolve());
        await send();

        const order = Object.keys(wrapper.emitted());
        expect(order.indexOf('confirmed')).toBeLessThan(order.indexOf('update:open'));
    });

    it('stays open and explains a rejected password', async () => {
        const wrapper = await open(() =>
            Promise.reject(new HttpRequestError('The password is incorrect.', 422)),
        );
        await send();

        expect(document.body.textContent).toContain('The password is incorrect.');
        expect(wrapper.emitted('confirmed')).toBeUndefined();
    });

    it('never shows the text of a failed request', async () => {
        await open(() => Promise.reject(new TypeError('Failed to fetch')));
        await send();

        expect(document.body.textContent).toContain('The password could not be confirmed.');
        expect(document.body.textContent).not.toContain('Failed to fetch');
    });
});

describe('PasskeySection', () => {
    const passkey = {
        uuid: 'passkey-1',
        name: 'Work laptop',
        authenticator: null,
        created_at: null,
        last_used_at: null,
    };

    const section = (remove: (uuid: string) => Promise<void>) =>
        mount(PasskeySection, {
            attachTo: document.body,
            props: {
                passkeys: [passkey],
                supported: true,
                adding: false,
                removingId: null,
                add: () => Promise.resolve(),
                remove,
                confirmPassword: () => Promise.resolve(),
                confirmWithPasskey: () => Promise.resolve(),
            },
        });

    const confirmRemoval = async (wrapper: ReturnType<typeof section>): Promise<void> => {
        await wrapper.get('[aria-label="Remove passkey Work laptop"]').trigger('click');
        await flushPromises();
        byText('Remove passkey').click();
        await flushPromises();
    };

    it('shows a failed removal inside the open dialog', async () => {
        const wrapper = section(() =>
            Promise.reject(new HttpRequestError('Cannot remove it now.', 409)),
        );
        await confirmRemoval(wrapper);

        expect(document.querySelector('[role="dialog"] [role="alert"]')?.textContent?.trim()).toBe(
            'Cannot remove it now.',
        );
    });

    it('asks for the password and then resumes the parked action', async () => {
        const remove = vi
            .fn<(uuid: string) => Promise<void>>()
            .mockRejectedValueOnce(new PasswordConfirmationRequiredError())
            .mockResolvedValue(undefined);
        const wrapper = section(remove);
        await confirmRemoval(wrapper);

        expect(document.body.textContent).toContain('Confirm it is you');

        const input = document.querySelector<HTMLInputElement>('input[name="password"]')!;
        input.value = 'secret-123';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await flushPromises();
        input.form!.requestSubmit();
        await flushPromises();

        expect(remove).toHaveBeenCalledTimes(2);
        expect(wrapper.text()).toContain('Passkey removed.');
    });
});
