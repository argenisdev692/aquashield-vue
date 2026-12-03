// @vitest-environment jsdom
import '@/test/observers';
import type * as Inertia from '@inertiajs/vue3';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';
import DataTableRowActions from '@/Components/DataTable/DataTableRowActions.vue';

const { router, post, put } = vi.hoisted(() => ({
    router: {
        delete: vi.fn<(url: string, options: unknown) => void>(),
        post: vi.fn<(url: string, data: unknown, options: unknown) => void>(),
        visit: vi.fn<(url: string) => void>(),
        reload: vi.fn<() => void>(),
        on: () => () => undefined,
    },
    post: vi.fn<(url: string, options: unknown) => void>(),
    put: vi.fn<(url: string, options: unknown) => void>(),
}));

vi.mock('@inertiajs/vue3', async (importOriginal) => {
    const actual = await importOriginal<typeof Inertia>();

    return {
        ...actual,
        Head: { render: () => null },
        Link: (await import('@/test/inertia')).LinkStub,
        router,
        useForm: (data: Record<string, never>) =>
            Object.assign(actual.useForm(data), { post, put }),
        usePage: () => ({ url: '/roles?page=2', props: { flash: {} } }),
    };
});

import PermissionsIndex from './Permissions/Index.vue';
import RoleForm from './Roles/components/RoleForm.vue';
import RolesIndex from './Roles/Index.vue';

enableAutoUnmount(afterEach);
beforeEach(() => {
    vi.clearAllMocks();
    document.body.innerHTML = '';
});

const role = {
    uuid: 'role-1',
    name: 'CLAIMS_REVIEWER',
    is_system: false,
    permissions_count: 1,
    users_count: 0,
    created_at: '2026-11-29T10:00:00+00:00',
};
const permission = {
    uuid: 'permission-1',
    name: 'APPROVE_CLAIM',
    group: 'CLAIM',
    is_system: false,
    roles_count: 0,
    users_count: 0,
    created_at: '2026-11-29T10:00:00+00:00',
};
const capabilities = {
    total: 1,
    filterOptions: { permissions: ['APPROVE_CLAIM'], groups: ['CLAIM'], roles: [] },
    canCreate: true,
    canUpdate: true,
    canDelete: true,
    canExport: true,
    canResetCache: true,
};

const render = async (component: Component, props: Record<string, unknown>) => {
    const wrapper = mount(component, { attachTo: document.body, props });
    await flushPromises();

    return wrapper;
};

const click = async (label: string): Promise<void> => {
    const match = [...document.body.querySelectorAll('button')].find(
        (element) => element.textContent?.trim() === label,
    );

    if (match === undefined) {
        throw new Error(`No button labelled ${label}`);
    }

    match.click();
    await flushPromises();
};

const select = async (
    wrapper: Awaited<ReturnType<typeof render>>,
    label: string,
): Promise<void> => {
    wrapper
        .findComponent(DataTableRowActions)
        .props('actions')
        .find((action) => action.label === label)!.onSelect!();
    await flushPromises();
};

describe('AccessControl pages', () => {
    it('deletes a role with the current view as the return target', async () => {
        const wrapper = await render(RolesIndex, { ...capabilities, rows: [role] });

        await select(wrapper, 'Delete');
        await click('Delete role');

        expect(router.delete).toHaveBeenCalledWith(
            '/roles/role-1',
            expect.objectContaining({ data: { return_to: '/roles?page=2' } }),
        );
    });

    it('offers no delete for a system role', async () => {
        const wrapper = await render(RolesIndex, {
            ...capabilities,
            rows: [{ ...role, is_system: true }],
        });

        const labels = wrapper
            .findComponent(DataTableRowActions)
            .props('actions')
            .map((action) => action.label);

        expect(labels).toEqual(['Edit']);
    });

    it('flushes the permission cache', async () => {
        await render(RolesIndex, { ...capabilities, rows: [role] });

        await click('Flush cache');

        expect(router.post).toHaveBeenCalledWith(
            '/access-control/cache-reset',
            {},
            expect.objectContaining({ preserveScroll: true }),
        );
    });

    it('renames a custom permission, uppercasing what is typed', async () => {
        const wrapper = await render(PermissionsIndex, { ...capabilities, rows: [permission] });

        await select(wrapper, 'Rename');
        const input = document.body.querySelector<HTMLInputElement>('input[name="name"]')!;
        input.value = 'reject_claim';
        input.dispatchEvent(new Event('input'));
        await flushPromises();
        expect(input.value).toBe('REJECT_CLAIM');
        await click('Save name');

        expect(put).toHaveBeenCalledWith(
            '/permissions/permission-1',
            expect.objectContaining({ preserveScroll: true }),
        );
    });

    it('creates a role through its own route', async () => {
        const wrapper = await render(RoleForm, {
            catalog: { permissions: [{ name: 'APPROVE_CLAIM', group: 'CLAIM', is_system: true }] },
        });

        await wrapper.get('input[name="name"]').setValue('auditor');
        await wrapper.get('form').trigger('submit');

        expect(post).toHaveBeenCalledWith('/roles', { preserveScroll: true });
    });
});
