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

const { post, remove, patch, transforms } = vi.hoisted(() => ({
    post: vi.fn<(url: string, options: unknown) => void>(),
    remove: vi.fn<(url: string, options?: Record<string, unknown>) => void>(),
    patch: vi.fn<(url: string, data: unknown, options?: Record<string, unknown>) => void>(),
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
            patch,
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
        usePage: () => ({ url: '/document-templates', props: { flash: {} } }),
    };
});

import TemplateForm from './components/TemplateForm.vue';
import {
    DOCUMENT_TEMPLATE_ADJUSTERS,
    DOCUMENT_TEMPLATE_ALLIANCES,
    DOCUMENT_TEMPLATES,
    hasPdfPreview,
    templateOwner,
} from './kinds';
import {
    TEMPLATE_MAX_FILE_MB,
    templateForm,
    templatePayload,
    templateSchema,
} from './schemas/documentTemplate';
import AllianceIndex from '@/Pages/DocumentTemplateAlliances/Index.vue';
import AdjusterIndex from '@/Pages/DocumentTemplateAdjusters/Index.vue';
import GeneralShow from '@/Pages/DocumentTemplates/Show.vue';

enableAutoUnmount(afterEach);
beforeEach(() => {
    vi.clearAllMocks();
    transforms.length = 0;
    document.body.innerHTML = '';
});

const UUID = '0192f0c0-0000-7000-8000-000000000020';
const COMPANY = { value: '0192f0c0-0000-7000-8000-0000000000c1', label: 'Acme Restoration' };
const ADJUSTER = { value: '0192f0c0-0000-7000-8000-0000000000a1', label: 'Grace Hopper' };

const template: Modules.DocumentTemplates.Data.DocumentTemplateData = {
    uuid: UUID,
    template_name: 'Master agreement',
    template_description: 'Signed once a year',
    template_type: 'Agreement',
    file_name: 'agreement.html',
    file_extension: 'html',
    uploaded_by_name: 'Ada Lovelace',
    alliance_company: null,
    public_adjuster: null,
    created_at: '2026-12-04T10:00:00+00:00',
    updated_at: null,
    deleted_at: null,
};

const allianceTemplate = { ...template, alliance_company: COMPANY };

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

describe('template schema', () => {
    const base = templateForm(DOCUMENT_TEMPLATES, []);
    const filled = { ...base, template_name: 'Agreement', template_type: 'Contract' };

    it('needs a file when creating, and not when editing', () => {
        const creating = templateSchema({ creating: true, owned: false }).safeParse(filled);
        const editing = templateSchema({ creating: false, owned: false }).safeParse(filled);

        expect(creating.success).toBe(false);
        expect(creating.error?.issues[0]?.path).toEqual(['file']);
        expect(editing.success).toBe(true);
    });

    it('needs the owner of an alliance or adjuster template', () => {
        const schema = templateSchema({
            creating: true,
            owned: true,
            ownerLabel: 'Alliance company',
        });
        const result = schema.safeParse({ ...filled, file: [file('a.pdf')] });

        expect(result.success).toBe(false);
        expect(result.error?.issues[0]?.message).toBe('Choose the alliance company');
        expect(
            schema.safeParse({ ...filled, owner_uuid: COMPANY.value, file: [file('a.pdf')] })
                .success,
        ).toBe(true);
    });

    it('takes a PDF, DOCX or HTML up to the size limit', () => {
        const schema = templateSchema({ creating: true, owned: false });

        for (const name of ['a.pdf', 'b.DOCX', 'c.html']) {
            expect(schema.safeParse({ ...filled, file: [file(name)] }).success).toBe(true);
        }

        expect(schema.safeParse({ ...filled, file: [file('d.exe')] }).success).toBe(false);
        expect(
            schema.safeParse({
                ...filled,
                file: [file('e.pdf', TEMPLATE_MAX_FILE_MB * 1024 * 1024 + 1)],
            }).success,
        ).toBe(false);
        expect(schema.safeParse({ ...filled, file: [file('f.pdf'), file('g.pdf')] }).success).toBe(
            false,
        );
    });

    it('requires the name and the type', () => {
        const result = templateSchema({ creating: false, owned: false }).safeParse(base);

        expect(result.success).toBe(false);
        expect(result.error?.issues.map((issue) => issue.path[0])).toEqual([
            'template_name',
            'template_type',
        ]);
    });
});

describe('template form values and payload', () => {
    it('starts empty for the owner no longer on offer', () => {
        const values = templateForm(DOCUMENT_TEMPLATE_ALLIANCES, [], allianceTemplate);
        const offered = templateForm(DOCUMENT_TEMPLATE_ALLIANCES, [COMPANY], allianceTemplate);

        expect(values.owner_uuid).toBe('');
        expect(offered.owner_uuid).toBe(COMPANY.value);
    });

    it('sends the owner under the field the server reads, and spoofs PUT on an edit', () => {
        const values = {
            ...templateForm(DOCUMENT_TEMPLATE_ALLIANCES, [COMPANY], allianceTemplate),
            file: [file('a.pdf')],
        };
        const created = templatePayload('alliance_company_uuid', values, false);
        const edited = templatePayload('alliance_company_uuid', { ...values, file: [] }, true);

        expect(created).toMatchObject({
            alliance_company_uuid: COMPANY.value,
            template_name: 'Master agreement',
        });
        expect(created).not.toHaveProperty('_method');
        expect(created.file).toBeInstanceOf(File);
        expect(edited._method).toBe('put');
        expect(edited).not.toHaveProperty('file');
    });

    it('names no owner for the company template', () => {
        const payload = templatePayload(
            null,
            templateForm(DOCUMENT_TEMPLATES, [], template),
            false,
        );

        expect(Object.keys(payload)).not.toContain('alliance_company_uuid');
        expect(Object.keys(payload)).not.toContain('public_adjuster_uuid');
    });
});

describe('template kinds', () => {
    it('reads the owner by kind and prints a PDF only for HTML', () => {
        const adjuster = { ...template, public_adjuster: ADJUSTER };

        expect(templateOwner(DOCUMENT_TEMPLATES, template)).toBeNull();
        expect(templateOwner(DOCUMENT_TEMPLATE_ALLIANCES, allianceTemplate)).toEqual(COMPANY);
        expect(templateOwner(DOCUMENT_TEMPLATE_ADJUSTERS, adjuster)).toEqual(ADJUSTER);
        expect(hasPdfPreview(template)).toBe(true);
        expect(hasPdfPreview({ ...template, file_extension: 'PDF' })).toBe(false);
    });
});

describe('TemplateForm', () => {
    it('refuses a missing file and owner before any request', async () => {
        const wrapper = await render(TemplateForm, {
            kind: DOCUMENT_TEMPLATE_ALLIANCES,
            owners: [COMPANY],
        });

        await wrapper.get('input[name="template_name"]').setValue('Agreement');
        await wrapper.get('input[name="template_type"]').setValue('Contract');
        await wrapper.get('form').trigger('submit');
        await flushPromises();

        expect(post).not.toHaveBeenCalled();
        expect(wrapper.text()).toContain('Choose the alliance company');
        expect(wrapper.text()).toContain('Choose a file');
    });

    it('creates through the kind’s own route as multipart', async () => {
        const wrapper = await render(TemplateForm, { kind: DOCUMENT_TEMPLATES });

        await wrapper.get('input[name="template_name"]').setValue('Agreement');
        await wrapper.get('input[name="template_type"]').setValue('Contract');
        const input = wrapper.get('input[type="file"]');
        Object.defineProperty(input.element, 'files', {
            value: [file('a.pdf')],
            configurable: true,
        });
        await input.trigger('change');
        await wrapper.get('form').trigger('submit');
        await flushPromises();

        expect(post).toHaveBeenCalledWith(
            '/document-templates',
            expect.objectContaining({ forceFormData: true }),
        );
        expect(wrapper.find('input[name="owner_uuid"], [name="owner_uuid"]').exists()).toBe(false);
    });

    it('saves an edit to the record’s route without asking for a file again', async () => {
        const wrapper = await render(TemplateForm, { kind: DOCUMENT_TEMPLATES, template });

        await wrapper.get('input[name="template_name"]').setValue('Master agreement 2027');
        await wrapper.get('form').trigger('submit');
        await flushPromises();

        expect(post).toHaveBeenCalledWith(`/document-templates/${UUID}`, expect.anything());
        expect(wrapper.text()).toContain('Current file: agreement.html');
        const payload = transforms[0]?.({
            template_name: 'Master agreement 2027',
            template_description: '',
            template_type: 'Agreement',
            owner_uuid: '',
            file: [],
        });

        expect(payload).toMatchObject({ _method: 'put' });
    });
});

describe('Document template pages', () => {
    const filters = {
        type: null,
        uploaded_by: null,
        alliance_company: null,
        date_from: null,
        date_to: null,
        public_adjuster: null,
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

    it('lists the owner column and links to the record, without accessibility violations', async () => {
        const wrapper = await render(AllianceIndex, {
            templates: { data: [allianceTemplate], current_page: 1, per_page: 15, total: 1 },
            filters,
            types: ['Agreement'],
            allianceCompanies: [COMPANY],
            ...abilities,
        });

        expect(wrapper.find(`a[href="/document-template-alliances/${UUID}"]`).exists()).toBe(true);
        expect(wrapper.text()).toContain('Acme Restoration');
        expect(wrapper.text()).toContain('Alliance company');
        expect(wrapper.find('a[href="/document-template-alliances/create"]').exists()).toBe(true);
        expect(await a11yViolations(wrapper.element.parentElement ?? document.body)).toEqual([]);
    });

    it('hides what the user may not do, and works without the adjuster list', async () => {
        const wrapper = await render(AdjusterIndex, {
            templates: {
                data: [{ ...template, public_adjuster: ADJUSTER }],
                current_page: 1,
                per_page: 15,
                total: 1,
            },
            filters,
            types: [],
            ...abilities,
            canCreate: false,
            canExport: false,
        });

        expect(wrapper.find('a[href="/document-template-adjusters/create"]').exists()).toBe(false);
        expect(wrapper.text()).toContain('Grace Hopper');
        expect(wrapper.text()).not.toContain('Export');
    });

    it('offers the file, the PDF preview of an HTML template, and edit and delete', async () => {
        const wrapper = await render(GeneralShow, {
            template: { data: template },
            canUpdate: true,
            canDelete: true,
            canRestore: false,
        });

        const links = wrapper.findAll('a').map((link) => link.attributes('href'));

        expect(links).toContain(`/document-templates/${UUID}/download`);
        expect(links).toContain(`/document-templates/${UUID}/pdf`);
        expect(links).toContain(`/document-templates/${UUID}/edit`);
        expect(wrapper.text()).toContain('Delete');
        expect(wrapper.find('a[href$="/pdf"]').attributes('rel')).toContain('noopener');
        expect(await a11yViolations(wrapper.element.parentElement ?? document.body)).toEqual([]);
    });

    it('offers only a restore for a deleted template, and no file', async () => {
        const wrapper = await render(GeneralShow, {
            template: { data: { ...template, deleted_at: '2026-12-05T10:00:00+00:00' } },
            canUpdate: false,
            canDelete: false,
            canRestore: true,
        });

        const links = wrapper.findAll('a').map((link) => link.attributes('href'));

        expect(links.some((href) => href?.endsWith('/download'))).toBe(false);
        expect(links.some((href) => href?.endsWith('/pdf'))).toBe(false);
        expect(wrapper.text()).toContain('Restore');
        expect(wrapper.text()).toContain('Deleted');

        const restore = wrapper.findAll('button').find((button) => button.text() === 'Restore');
        await restore?.trigger('click');

        expect(patch.mock.calls[0]?.[0]).toBe(`/document-templates/${UUID}/restore`);
    });

    it('asks before deleting, then deletes through the record’s route', async () => {
        const wrapper = await render(GeneralShow, {
            template: { data: template },
            canUpdate: false,
            canDelete: true,
            canRestore: false,
        });

        await wrapper
            .findAll('button')
            .find((button) => button.text() === 'Delete')
            ?.trigger('click');
        await flushPromises();

        expect(remove).not.toHaveBeenCalled();
        expect(document.body.textContent).toContain('Delete document template?');

        const confirm = [...document.body.querySelectorAll('button')].find(
            (button) =>
                button.textContent?.trim() === 'Delete' && button.closest('[role="dialog"]'),
        );
        confirm?.click();
        await flushPromises();

        expect(remove.mock.calls[0]?.[0]).toBe(`/document-templates/${UUID}`);
    });
});
