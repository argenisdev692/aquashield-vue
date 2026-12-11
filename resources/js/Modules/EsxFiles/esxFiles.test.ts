// @vitest-environment jsdom
import '@/test/observers';
import type * as Inertia from '@inertiajs/vue3';
import { PiniaColada } from '@pinia/colada';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';
import { a11yViolations } from '@/test/a11y';

type Values = Record<string, unknown>;

const { post, put, remove, transforms } = vi.hoisted(() => ({
    post: vi.fn<(url: string, options: unknown) => void>(),
    put: vi.fn<(url: string, data: unknown, options?: Record<string, unknown>) => void>(),
    remove: vi.fn<(url: string, options?: Record<string, unknown>) => void>(),
    transforms: [] as ((data: Values) => unknown)[],
}));

vi.mock('@inertiajs/vue3', async (importOriginal) => {
    const actual = await importOriginal<typeof Inertia>();

    return {
        ...actual,
        Head: { render: () => null },
        Link: (await import('@/test/inertia')).LinkStub,
        router: {
            on: () => () => undefined,
            visit: vi.fn<(url: string) => void>(),
            post: vi.fn<() => void>(),
            patch: vi.fn<() => void>(),
            put,
            delete: remove,
        },
        useForm: (data: Record<string, string>) => {
            const form = actual.useForm(data);

            return Object.assign(form, {
                post,
                transform: (callback: (data: Values) => unknown) => {
                    transforms.push(callback);

                    return form;
                },
            });
        },
        usePage: () => ({ url: '/esx-files', props: { flash: {} } }),
    };
});

import EsxFileForm from './components/EsxFileForm.vue';
import { ESX_MAX_FILE_MB, esxFileForm, esxFilePayload, esxFileSchema } from './schemas/esxFile';
import EsxIndex from '@/Pages/EsxFiles/Index.vue';
import EsxShow from '@/Pages/EsxFiles/Show.vue';

enableAutoUnmount(afterEach);
beforeEach(() => {
    vi.clearAllMocks();
    transforms.length = 0;
    document.body.innerHTML = '';
});

const UUID = '0192f0c0-0000-7000-8000-000000000030';
const OWNER = { value: '0192f0c0-0000-7000-8000-0000000000a1', label: 'Grace Hopper' };
const GUEST = { value: '0192f0c0-0000-7000-8000-0000000000a2', label: 'Ada Lovelace' };

const esx: Modules.EsxFiles.Data.EsxFileData = {
    uuid: UUID,
    file_name: 'Smith kitchen fire',
    file_size: 2_500_000,
    uploader: OWNER,
    assignees: [GUEST],
    can_manage: true,
    created_at: '2026-12-04T10:00:00+00:00',
    updated_at: null,
    deleted_at: null,
};

const file = (name: string, bytes = 10): File => new File([new Uint8Array(bytes)], name);

const render = async (component: Component, props: Values) => {
    const wrapper = mount(component, {
        attachTo: document.body,
        props,
        global: { plugins: [createPinia(), PiniaColada], stubs: { AppLayout: true } },
    });
    await flushPromises();

    return wrapper;
};

describe('ESX file schema', () => {
    const base = esxFileForm();

    it('needs a file when creating, and not when editing', () => {
        const creating = esxFileSchema({ creating: true }).safeParse(base);
        const editing = esxFileSchema({ creating: false }).safeParse(base);

        expect(creating.success).toBe(false);
        expect(creating.error?.issues[0]?.path).toEqual(['file']);
        expect(editing.success).toBe(true);
    });

    it('takes an .esx up to the size limit, one at a time', () => {
        const schema = esxFileSchema({ creating: true });

        expect(schema.safeParse({ ...base, file: [file('a.esx')] }).success).toBe(true);
        expect(schema.safeParse({ ...base, file: [file('B.ESX')] }).success).toBe(true);
        expect(schema.safeParse({ ...base, file: [file('c.zip')] }).success).toBe(false);
        expect(
            schema.safeParse({
                ...base,
                file: [file('d.esx', ESX_MAX_FILE_MB * 1024 * 1024 + 1)],
            }).success,
        ).toBe(false);
        expect(schema.safeParse({ ...base, file: [file('e.esx'), file('f.esx')] }).success).toBe(
            false,
        );
    });

    it('leaves the name optional but refuses a path separator or a control character', () => {
        const schema = esxFileSchema({ creating: false });

        expect(schema.safeParse({ ...base, file_name: 'Smith / kitchen' }).success).toBe(false);
        expect(schema.safeParse({ ...base, file_name: 'a\\b' }).success).toBe(false);
        expect(schema.safeParse({ ...base, file_name: 'tab\there' }).success).toBe(false);
        expect(schema.safeParse({ ...base, file_name: 'x'.repeat(201) }).success).toBe(false);
        expect(schema.safeParse({ ...base, file_name: 'Smith kitchen' }).success).toBe(true);
    });
});

describe('ESX file form values and payload', () => {
    it('starts from the stored name and never from its file', () => {
        expect(esxFileForm(esx)).toEqual({ file_name: 'Smith kitchen fire', file: [] });
    });

    it('leaves a blank name and a missing file out, and spoofs PUT on an edit', () => {
        const created = esxFilePayload({ file_name: '', file: [file('a.esx')] }, false);
        const edited = esxFilePayload({ file_name: 'Renamed', file: [] }, true);

        expect(created).not.toHaveProperty('file_name');
        expect(created).not.toHaveProperty('_method');
        expect(created.file).toBeInstanceOf(File);
        expect(edited).toEqual({ _method: 'put', file_name: 'Renamed' });
    });
});

describe('EsxFileForm', () => {
    it('refuses a missing file before any request', async () => {
        const wrapper = await render(EsxFileForm, {});

        await wrapper.get('form').trigger('submit');
        await flushPromises();

        expect(post).not.toHaveBeenCalled();
        expect(wrapper.text()).toContain('Choose a file');
    });

    it('uploads as multipart to the list route', async () => {
        const wrapper = await render(EsxFileForm, {});
        const input = wrapper.get('input[type="file"]');

        Object.defineProperty(input.element, 'files', {
            value: [file('a.esx')],
            configurable: true,
        });
        await input.trigger('change');
        await wrapper.get('form').trigger('submit');
        await flushPromises();

        expect(post).toHaveBeenCalledWith(
            '/esx-files',
            expect.objectContaining({ forceFormData: true }),
        );
    });

    it('saves a rename to the record’s route without asking for a file again', async () => {
        const wrapper = await render(EsxFileForm, { file: esx });

        await wrapper.get('input[name="file_name"]').setValue('Smith kitchen 2027');
        await wrapper.get('form').trigger('submit');
        await flushPromises();

        expect(post).toHaveBeenCalledWith(`/esx-files/${UUID}`, expect.anything());
        expect(wrapper.text()).toContain('Current file: Smith kitchen fire');
        expect(transforms[0]?.({ file_name: 'Smith kitchen 2027', file: [] })).toEqual({
            _method: 'put',
            file_name: 'Smith kitchen 2027',
        });
    });
});

describe('ESX file pages', () => {
    const filters = {
        uploaded_by: null,
        public_adjuster: null,
        date_from: null,
        date_to: null,
        search: null,
        trashed: false,
        sort: '-created_at',
        page: 1,
        perPage: 15,
    };
    const abilities = {
        canCreate: true,
        canView: true,
        canUpdate: true,
        canDelete: true,
        canRestore: true,
        canBulkDelete: true,
        canBulkRestore: true,
        canExport: true,
    };
    const collection = (data: Modules.EsxFiles.Data.EsxFileData[]) => ({
        data,
        current_page: 1,
        per_page: 15,
        total: data.length,
    });

    it('lists the file with its link and recipients, without accessibility violations', async () => {
        const wrapper = await render(EsxIndex, {
            files: collection([esx]),
            filters,
            publicAdjusters: [OWNER, GUEST],
            ...abilities,
            canAssign: true,
        });

        expect(wrapper.find(`a[href="/esx-files/${UUID}"]`).exists()).toBe(true);
        expect(wrapper.find('a[href="/esx-files/create"]').exists()).toBe(true);
        expect(wrapper.text()).toContain('2.4 MB');
        expect(wrapper.text()).toContain('Grace Hopper');
        expect(wrapper.text()).toContain('Ada Lovelace');
        expect(await a11yViolations(wrapper.element.parentElement ?? document.body)).toEqual([]);
    });

    it('hides what the user may not do, and works without the adjuster list', async () => {
        const wrapper = await render(EsxIndex, {
            files: collection([{ ...esx, assignees: null, can_manage: false }]),
            filters,
            ...abilities,
            canCreate: false,
            canUpdate: false,
            canDelete: false,
            canBulkDelete: false,
            canBulkRestore: false,
            canExport: false,
            canAssign: false,
        });

        expect(wrapper.find('a[href="/esx-files/create"]').exists()).toBe(false);
        expect(wrapper.text()).toContain('Not shown');
        expect(wrapper.text()).not.toContain('Ada Lovelace');
    });

    it('says when nothing matches', async () => {
        const wrapper = await render(EsxIndex, {
            files: collection([]),
            filters,
            ...abilities,
            canAssign: false,
        });

        expect(wrapper.text()).toContain('No ESX files yet');
    });

    const showProps = {
        file: { data: esx },
        canUpdate: true,
        canDelete: true,
        canRestore: false,
        canAssign: true,
        publicAdjusters: [OWNER, GUEST],
    };

    it('shows the details with a plain download link', async () => {
        const wrapper = await render(EsxShow, showProps);

        expect(wrapper.find(`a[href="/esx-files/${UUID}/download"]`).exists()).toBe(true);
        expect(wrapper.find(`a[href="/esx-files/${UUID}/edit"]`).exists()).toBe(true);
        expect(wrapper.text()).toContain('2.4 MB');
        expect(await a11yViolations(wrapper.element.parentElement ?? document.body)).toEqual([]);
    });

    it('offers no download or edit for a deleted file, only restore', async () => {
        const wrapper = await render(EsxShow, {
            ...showProps,
            file: { data: { ...esx, deleted_at: '2026-12-05T10:00:00+00:00' } },
            canUpdate: false,
            canDelete: false,
            canRestore: true,
            canAssign: false,
        });

        expect(wrapper.find(`a[href="/esx-files/${UUID}/download"]`).exists()).toBe(false);
        expect(wrapper.text()).toContain('Restore');
        expect(wrapper.text()).toContain('Deleted');
    });

    it('lists the recipients read-only for a user who cannot assign, and nothing for one who may not know', async () => {
        const reader = await render(EsxShow, { ...showProps, canAssign: false });

        expect(reader.text()).toContain('Ada Lovelace');
        expect(reader.find('button[type="submit"]').exists()).toBe(false);

        const stranger = await render(EsxShow, {
            ...showProps,
            file: { data: { ...esx, assignees: null } },
            canAssign: false,
        });

        expect(stranger.text()).not.toContain('Shared with');
    });

    it('sends the whole set of adjusters when sharing, and nothing while it is unchanged', async () => {
        const wrapper = await render(EsxShow, showProps);
        const save = wrapper.get('button[type="submit"]');

        expect(save.attributes('disabled')).toBeDefined();

        await wrapper.get('[role="combobox"]').trigger('click');
        await flushPromises();
        const options = Array.from(document.body.querySelectorAll('[role="option"]'));
        const grace = options.find((option) => option.textContent?.includes('Grace Hopper'));

        grace?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await flushPromises();
        await wrapper.get('button[type="submit"]').trigger('click');
        await flushPromises();

        expect(put).toHaveBeenCalledTimes(1);
        expect(put).toHaveBeenCalledWith(
            `/esx-files/${UUID}/assignments`,
            { public_adjuster_uuids: [GUEST.value, OWNER.value] },
            expect.objectContaining({ preserveScroll: true }),
        );
    });
});
