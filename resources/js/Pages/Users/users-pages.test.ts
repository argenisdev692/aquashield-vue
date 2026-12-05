// @vitest-environment jsdom
import { propOf } from '@/test/props';
import '@/test/observers';
import { PiniaColada } from '@pinia/colada';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';
import DataTableKit from '@/Components/DataTable/DataTableKit.vue';
import { a11yViolations } from '@/test/a11y';

const { reload, requestJson } = vi.hoisted(() => ({
    reload: vi.fn<(options: { onFinish?: () => void }) => void>(),
    requestJson: vi.fn<(url: string) => Promise<unknown>>(),
}));

vi.mock('@inertiajs/vue3', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@inertiajs/vue3')>()),
    Head: { render: () => null },
    Link: (await import('@/test/inertia')).LinkStub,
    router: {
        reload,
        visit: () => undefined,
        post: () => undefined,
        on: () => () => undefined,
    },
    usePage: () => ({ url: '/users', props: { flash: {}, cookieConsent: null, authIdle: null } }),
}));

vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/http')>()),
    requestJson,
}));

import Activate from './Activate.vue';
import Create from './Create.vue';
import Edit from './Edit.vue';
import Index from './Index.vue';
import Show from './Show.vue';

enableAutoUnmount(afterEach);
beforeEach(() => {
    reload.mockReset();
    requestJson.mockReset();
    requestJson.mockResolvedValue({ views: [] });
    vi.stubGlobal('matchMedia', (query: string) => ({
        matches: false,
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
    }));
});

const user = {
    uuid: 'user-1',
    name: 'Ada Lovelace',
    first_name: 'Ada',
    last_name: 'Lovelace',
    email: 'ada@gmail.com',
    username: 'ada',
    phone: '',
    date_of_birth: null,
    address: null,
    address_2: null,
    zip_code: null,
    city: null,
    state: null,
    country: null,
    latitude: null,
    longitude: null,
    gender: null,
    roles: ['Staff'],
    direct_permissions: [],
    status: 'active',
    status_label: 'Active',
    is_super_admin: false,
    email_verified: true,
    must_change_password: false,
    invitation_sent_at: null,
    activated_at: null,
    suspended_at: null,
    created_at: '2026-11-01T12:00:00+00:00',
    deleted_at: null,
};
const catalog = { roles: [{ name: 'Staff', permissions: ['VIEW_ANY_LEAD'] }], permissions: [] };

const indexProps = {
    rows: [user],
    total: 1,
    catalog,
    currentUserUuid: 'someone-else',
    activeSuperAdminCount: 2,
    canView: true,
    canCreate: true,
    canUpdate: true,
    canManageStatus: true,
    canAssignRoles: true,
    canDelete: true,
    canRestore: true,
    canExport: true,
    canBulkDelete: true,
    canBulkRestore: true,
};

const render = async (page: Component, props: Record<string, unknown>) => {
    const wrapper = mount(page, {
        attachTo: document.body,
        props,
        global: { plugins: [createPinia(), PiniaColada] },
    });
    await flushPromises();

    return wrapper;
};

describe('Users pages', () => {
    it('releases the table after a bulk action even though the bulk bar unmounts', async () => {
        const wrapper = await render(Index, indexProps);
        requestJson.mockResolvedValue({ updated: 1, skipped: [] });

        await wrapper.get('[role="checkbox"][aria-label*="Ada"]').trigger('click');
        await flushPromises();
        await wrapper
            .findAll('button')
            .find((button) => button.text() === 'Activate')!
            .trigger('click');
        await flushPromises();

        expect(propOf(wrapper.findComponent(DataTableKit), 'busy')).toBe(true);

        // The reload replaces the rows, which clears the selection and the bar.
        await wrapper.setProps({ rows: [{ ...user }] });
        await flushPromises();
        reload.mock.calls[0]![0].onFinish?.();
        await flushPromises();

        expect(propOf(wrapper.findComponent(DataTableKit), 'busy')).toBe(false);
        expect(wrapper.text()).toContain('1 account activated.');
    });

    it('renders the profile control panel and the edit form', async () => {
        const show = await render(Show, {
            user,
            catalog,
            activeSuperAdminCount: 2,
            canUpdate: true,
            canDelete: true,
            canRestore: true,
            canSuspend: true,
            canActivate: true,
            canResendInvitation: false,
            canSendPasswordReset: true,
            canAssignRoles: true,
            canAssignPermissions: true,
            invitationExpiresInHours: 48,
            passwordResetExpiresInMinutes: 60,
        });
        expect(show.get('h1').text()).toBe('Ada Lovelace');
        expect(show.text()).toContain('Send password-set link');
        expect(show.text()).toContain('VIEW_ANY_LEAD');

        const edit = await render(Edit, { user, googleMapsApiKey: '' });
        expect(edit.get<HTMLInputElement>('input[name="username"]').element.value).toBe('ada');
        // An untouched value is not probed.
        expect(requestJson).not.toHaveBeenCalled();
    });

    it('asks for a temporary password only on the manual handover', async () => {
        const wrapper = await render(Create, { catalog, googleMapsApiKey: '' });
        expect(wrapper.find('input[name="temporary_password"]').exists()).toBe(false);

        await wrapper.get('[role="switch"]').trigger('click');

        expect(wrapper.find('input[name="temporary_password"]').exists()).toBe(true);
    });

    it('explains an unusable invitation instead of showing the form', async () => {
        const wrapper = await render(Activate, {
            user: null,
            state: 'expired',
            message: 'This invitation expired.',
            actionUrl: null,
            expiresInHours: 48,
        });

        expect(wrapper.get('[role="alert"]').text()).toContain('expired');
        expect(wrapper.find('form').exists()).toBe(false);
    });

    it('has no structural accessibility violations on the create form', async () => {
        await render(Create, { catalog, googleMapsApiKey: '' });

        expect(await a11yViolations(document.body)).toEqual([]);
    });
});
