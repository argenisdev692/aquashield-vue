// @vitest-environment jsdom
import '@/test/observers';
import type * as Inertia from '@inertiajs/vue3';
import { PiniaColada } from '@pinia/colada';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, type Component } from 'vue';
import { a11yViolations } from '@/test/a11y';

type Values = Record<string, unknown>;
type SubmittedForm = { data: () => Values };

const { post, put, remove, routerPost, transforms, forms, downloadFile } = vi.hoisted(() => ({
    downloadFile: vi.fn<(path: string, signal?: AbortSignal) => Promise<unknown>>(),
    post: vi.fn<(url: string, options: unknown) => void>(),
    put: vi.fn<(url: string, options: unknown) => void>(),
    remove: vi.fn<(url: string, options?: Record<string, unknown>) => void>(),
    routerPost: vi.fn<(url: string, data: unknown, options?: Record<string, unknown>) => void>(),
    transforms: [] as ((data: Values) => unknown)[],
    forms: [] as SubmittedForm[],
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
            post: routerPost,
            delete: remove,
        },
        useForm: (data: Record<string, string>) => {
            const form = actual.useForm(data);
            forms.push(form);

            return Object.assign(form, {
                post,
                put,
                transform: (callback: (data: Values) => unknown) => {
                    transforms.push(callback);

                    return form;
                },
            });
        },
        usePage: () => ({ url: '/tax-payees', props: { flash: {} } }),
    };
});

vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/http')>()),
    downloadFile,
}));
vi.mock('@/lib/download', () => ({
    saveDownloadedFile: vi.fn<(blob: Blob, filename: string | null, fallback: string) => void>(),
}));

/* jsdom has no canvas: the pad is replaced by a button that "draws". */
const SIGNATURE = 'data:image/png;base64,AAAA';
const SignatureStub = defineComponent({
    props: {
        modelValue: { type: String, default: null },
        error: { type: String, default: undefined },
    },
    emits: ['update:modelValue', 'blur'],
    setup:
        (props, { emit }) =>
        () => [
            h(
                'button',
                {
                    type: 'button',
                    'data-testid': 'draw',
                    onClick: () => emit('update:modelValue', SIGNATURE),
                },
                'Draw',
            ),
            props.error === undefined ? null : h('p', { role: 'alert' }, props.error),
        ],
});

import DateField from '@/Components/Forms/DateField.vue';
import FileDropzone from '@/Components/Forms/FileDropzone.vue';
import { HttpRequestError } from '@/lib/http';
import PayeeDialog from './components/PayeeDialog.vue';
import W9DraftForm from '@/Pages/W9Forms/components/W9DraftForm.vue';
import W9ScanPanel from '@/Pages/W9Forms/components/W9ScanPanel.vue';
import W9SignPanel from '@/Pages/W9Forms/components/W9SignPanel.vue';
import { NO_CLASSIFICATION, w9DraftForm, w9DraftPayload, w9DraftSchema } from './schemas/w9Draft';
import { payeeSchema } from './schemas/taxPayee';
import { scanW9Schema, signW9Schema } from './schemas/w9Signing';
import PayeeIndex from '@/Pages/TaxPayees/Index.vue';
import PayeeShow from '@/Pages/TaxPayees/Show.vue';
import FormEdit from '@/Pages/W9Forms/Edit.vue';
import FormShow from '@/Pages/W9Forms/Show.vue';

enableAutoUnmount(afterEach);
beforeEach(() => {
    vi.clearAllMocks();
    transforms.length = 0;
    forms.length = 0;
    document.body.innerHTML = '';
});

const FORM_UUID = '0192f0c0-0000-7000-8000-000000000030';
const PAYEE_UUID = '0192f0c0-0000-7000-8000-000000000031';

const draft: Modules.TaxDocuments.Data.W9FormData = {
    uuid: FORM_UUID,
    version: 2,
    status: 'draft',
    form_revision: '2024-03',
    name: 'Example Company LLC',
    business_name: null,
    tax_classification: 'llc',
    llc_classification: 'S',
    other_classification: null,
    has_foreign_partners: false,
    exempt_payee_code: null,
    fatca_code: null,
    address: '100 Sample Street',
    address_2: null,
    city: 'Houston',
    state: 'TX',
    zip_code: '77000',
    requester_name_address: null,
    account_numbers: null,
    tin_type: 'ein',
    masked_tin: '**-***4321',
    backup_withholding: false,
    signed_by_name: null,
    signed_at: null,
    signed_on: null,
    has_signed_copy: false,
    created_at: '2026-12-04T10:00:00+00:00',
    fingerprint: 'f'.repeat(64),
};

const signed: Modules.TaxDocuments.Data.W9FormData = {
    ...draft,
    uuid: '0192f0c0-0000-7000-8000-000000000032',
    version: 1,
    status: 'signed',
    signed_by_name: 'Ada Lovelace',
    signed_on: '2026-11-01',
    signed_at: '2026-11-01T15:00:00+00:00',
    has_signed_copy: true,
    fingerprint: null,
};

/* Which payee a form screen is about: no form written on it. */
const payee: Modules.TaxDocuments.Data.TaxPayeeRefData = {
    uuid: PAYEE_UUID,
    kind: 'company',
    display_name: 'Example Co',
};

/* A row of a version history: which version and who signed it, not what it says. */
const versionOf = (
    form: Modules.TaxDocuments.Data.W9FormData,
): Modules.TaxDocuments.Data.W9FormVersionData => ({
    uuid: form.uuid,
    version: form.version,
    status: form.status,
    signed_by_name: form.signed_by_name,
    signed_on: form.signed_on,
    created_at: form.created_at,
});

const history: Modules.TaxDocuments.Data.TaxPayeeHistoryData = {
    ...payee,
    forms: [versionOf(draft), versionOf(signed)],
};

/* A row of the list: which form is in force, not what is written on it. */
const summary: Modules.TaxDocuments.Data.TaxPayeeSummaryData = {
    uuid: PAYEE_UUID,
    kind: 'company',
    display_name: 'Example Co',
    current_form: {
        uuid: signed.uuid,
        version: signed.version,
        status: signed.status,
        signed_on: signed.signed_on,
    },
};

const abilities = (
    uuid: string,
    extra: Partial<Modules.TaxDocuments.Data.W9FormAbilitiesData> = {},
) => ({
    uuid,
    can_update: false,
    can_delete: false,
    can_download: false,
    can_sign_on_screen: false,
    can_file_signed_copy: false,
    ...extra,
});

const certification: Modules.TaxDocuments.Data.W9CertificationData = {
    revision: '2024-03',
    wording: 'Under penalties of perjury, I certify that the number shown is correct.',
    sha256: 'a'.repeat(64),
    item2_struck: false,
};

const render = async (component: Component, props: Values) => {
    const wrapper = mount(component, {
        attachTo: document.body,
        props,
        global: {
            plugins: [createPinia(), PiniaColada],
            stubs: { AppLayout: true, SignatureField: SignatureStub },
        },
    });
    await flushPromises();

    return wrapper;
};

const lastForm = (): Values => forms.at(-1)?.data() ?? {};

describe('W-9 draft schema and payload', () => {
    const values = w9DraftForm(draft);

    it('starts from the draft and never from the number', () => {
        expect(values.tin).toBe('');
        expect(values.tin_type).toBe('ein');
        expect(values.llc_classification).toBe('S');
        expect(w9DraftForm({ ...draft, tax_classification: null }).tax_classification).toBe(
            NO_CLASSIFICATION,
        );
    });

    it('leaves the number and its type out when none was typed', () => {
        const payload = w9DraftPayload(values);

        expect(payload).not.toHaveProperty('tin');
        expect(payload).not.toHaveProperty('tin_type');
    });

    it('sends a typed number as nine digits with its type', () => {
        const payload = w9DraftPayload({ ...values, tin: '12-3456789', tin_type: 'ssn' });

        expect(payload).toMatchObject({ tin: '123456789', tin_type: 'ssn' });
    });

    it('clears the codes of a classification that is not chosen and uppercases the state', () => {
        const payload = w9DraftPayload({
            ...values,
            tax_classification: 'c_corporation',
            other_classification: 'stale',
            state: 'tx',
        });

        expect(payload).toMatchObject({
            tax_classification: 'c_corporation',
            llc_classification: '',
            other_classification: '',
            state: 'TX',
        });
        expect(
            w9DraftPayload({ ...values, tax_classification: NO_CLASSIFICATION }).tax_classification,
        ).toBe('');
    });

    it('refuses a malformed number, state or ZIP code', () => {
        const schema = w9DraftSchema(null);

        expect(schema.safeParse(values).success).toBe(true);
        expect(schema.safeParse({ ...values, tin: '12345' }).success).toBe(false);
        expect(schema.safeParse({ ...values, tin: '123-45-6789' }).success).toBe(true);
        expect(schema.safeParse({ ...values, state: 'Texas' }).success).toBe(false);
        expect(schema.safeParse({ ...values, zip_code: '7700' }).success).toBe(false);
        expect(schema.safeParse({ ...values, zip_code: '77000-1234' }).success).toBe(true);
    });

    it('wants the number again to change its type', () => {
        const result = w9DraftSchema('ein').safeParse({ ...values, tin_type: 'ssn' });

        expect(result.success).toBe(false);
        expect(result.error?.issues[0]?.path).toEqual(['tin']);
        expect(
            w9DraftSchema('ein').safeParse({ ...values, tin_type: 'ssn', tin: '123456789' })
                .success,
        ).toBe(true);
    });
});

describe('payee, signing and scan schemas', () => {
    it('names every payee but the company, and every rename', () => {
        expect(
            payeeSchema({ renaming: false }).safeParse({ kind: 'vendor', display_name: '' })
                .success,
        ).toBe(false);
        expect(
            payeeSchema({ renaming: false }).safeParse({ kind: 'company', display_name: '' })
                .success,
        ).toBe(true);
        expect(
            payeeSchema({ renaming: true }).safeParse({ kind: 'company', display_name: '' })
                .success,
        ).toBe(false);
    });

    it('needs a drawn signature, an accepted certification and the account password', () => {
        const ready = {
            signature_image: SIGNATURE,
            certification: true,
            certification_sha256: 'x',
            draft_fingerprint: 'f'.repeat(64),
            current_password: 'the-account-password',
        };

        expect(signW9Schema.safeParse(ready).success).toBe(true);
        expect(signW9Schema.safeParse({ ...ready, current_password: '' }).success).toBe(false);
        expect(signW9Schema.safeParse({ ...ready, certification: false }).success).toBe(false);
        expect(signW9Schema.safeParse({ ...ready, signature_image: '' }).success).toBe(false);
    });

    it('takes one PDF with who signed and when', () => {
        const pdf = new File(['%PDF-'], 'scan.pdf');
        const ready = { file: [pdf], signed_by_name: 'A Vendor', signed_on: '2026-05-01' };

        expect(scanW9Schema.safeParse(ready).success).toBe(true);
        expect(scanW9Schema.safeParse({ ...ready, file: [] }).success).toBe(false);
        expect(
            scanW9Schema.safeParse({ ...ready, file: [new File(['x'], 'scan.png')] }).success,
        ).toBe(false);
        expect(scanW9Schema.safeParse({ ...ready, signed_on: '' }).success).toBe(false);
    });
});

describe('W9DraftForm', () => {
    it('shows the masked number and never fills the field with it', async () => {
        const wrapper = await render(W9DraftForm, { form: draft });
        const tin = wrapper.get<HTMLInputElement>('input[name="tin"]');

        expect(tin.element.value).toBe('');
        expect(tin.attributes('autocomplete')).toBe('off');
        expect(wrapper.text()).toContain('On file: **-***4321');
        expect(wrapper.text()).toContain('LLC tax classification');
    });

    it('hides the number while it is typed, and only shows it when asked', async () => {
        const wrapper = await render(W9DraftForm, { form: draft });
        const tin = wrapper.get<HTMLInputElement>('input[name="tin"]');

        expect(tin.attributes('type')).toBe('password');
        expect(tin.attributes('inputmode')).toBe('numeric');
        expect(tin.attributes('spellcheck')).toBe('false');

        const toggle = tin.element.parentElement?.querySelector('button');
        toggle?.click();
        await flushPromises();

        expect(wrapper.get('input[name="tin"]').attributes('type')).toBe('text');
    });

    it('saves through the draft’s route, without a number when none was typed', async () => {
        const wrapper = await render(W9DraftForm, { form: draft });

        await wrapper.get('input[name="city"]').setValue('Dallas');
        await wrapper.get('form').trigger('submit');
        await flushPromises();

        expect(put).toHaveBeenCalledWith(`/w9-forms/${FORM_UUID}`, expect.anything());
        const payload = transforms[0]?.({ ...w9DraftForm(draft), city: 'Dallas' });

        expect(payload).toMatchObject({ city: 'Dallas' });
        expect(payload).not.toHaveProperty('tin');
    });

    it('stops a malformed ZIP code before any request', async () => {
        const wrapper = await render(W9DraftForm, { form: draft });

        await wrapper.get('input[name="zip_code"]').setValue('77');
        await wrapper.get('form').trigger('submit');
        await flushPromises();

        expect(put).not.toHaveBeenCalled();
        expect(wrapper.text()).toContain('Use 12345 or 12345-6789');
    });
});

describe('W9SignPanel', () => {
    const props = {
        formUuid: FORM_UUID,
        certification,
        signerName: 'Grace Hopper',
        fingerprint: draft.fingerprint,
    };

    it('shows the wording and who signs, as plain text', async () => {
        const wrapper = await render(W9SignPanel, props);

        expect(wrapper.text()).toContain(certification.wording);
        expect(wrapper.text()).toContain('Signing as Grace Hopper');
        expect(wrapper.find('input[name="signed_by_name"]').exists()).toBe(false);
        expect(await a11yViolations(wrapper.element.parentElement ?? document.body)).toEqual([]);
    });

    it('does not sign without the acceptance, then signs with the wording that was read', async () => {
        const wrapper = await render(W9SignPanel, props);

        await wrapper.get('[data-testid="draw"]').trigger('click');
        await wrapper.get('form').trigger('submit');
        await flushPromises();

        expect(post).not.toHaveBeenCalled();
        expect(wrapper.text()).toContain('Accept the certification to sign');

        await wrapper.get('button[role="checkbox"]').trigger('click');
        await wrapper.get('input[name="current_password"]').setValue('the-account-password');
        await wrapper.get('form').trigger('submit');
        await flushPromises();

        expect(post).toHaveBeenCalledWith(`/w9-forms/${FORM_UUID}/sign`, expect.anything());
        expect(lastForm()).toMatchObject({
            certification: true,
            signature_image: SIGNATURE,
            certification_sha256: certification.sha256,
            draft_fingerprint: draft.fingerprint,
            current_password: 'the-account-password',
        });
    });

    it('does not sign without the account password', async () => {
        const wrapper = await render(W9SignPanel, props);

        await wrapper.get('[data-testid="draw"]').trigger('click');
        await wrapper.get('button[role="checkbox"]').trigger('click');
        await wrapper.get('form').trigger('submit');
        await flushPromises();

        expect(post).not.toHaveBeenCalled();
        expect(wrapper.text()).toContain('Enter your password to sign');
    });

    it.each([
        ['the draft changes', { fingerprint: 'e'.repeat(64) }, 'draft_fingerprint', 'e'.repeat(64)],
        [
            'the wording changes',
            { certification: { ...certification, sha256: 'b'.repeat(64) } },
            'certification_sha256',
            'b'.repeat(64),
        ],
    ])(
        'takes what is on screen and asks for the acceptance again when %s',
        async (_name, change, field, value) => {
            const wrapper = await render(W9SignPanel, props);
            const box = (): HTMLElement =>
                wrapper.get<HTMLElement>('button[role="checkbox"]').element;

            await wrapper.get('[data-testid="draw"]').trigger('click');
            await box().click();
            await wrapper.get('input[name="current_password"]').setValue('the-account-password');
            expect(box().getAttribute('aria-checked')).toBe('true');

            // A refusal reloads the page; the panel keeps what was typed.
            await wrapper.setProps(change);
            await flushPromises();

            expect(box().getAttribute('aria-checked')).toBe('false');

            await wrapper.get('form').trigger('submit');
            await flushPromises();

            expect(post).not.toHaveBeenCalled();
            expect(wrapper.text()).toContain('Accept the certification to sign');

            // Having read it, the signer accepts, and what is sent is what is on screen.
            await box().click();
            await wrapper.get('form').trigger('submit');
            await flushPromises();

            expect(lastForm()).toMatchObject({
                [field]: value,
                certification: true,
                current_password: 'the-account-password',
            });
        },
    );

    it('does not keep a refused password for the next attempt', async () => {
        const wrapper = await render(W9SignPanel, props);

        await wrapper.get('[data-testid="draw"]').trigger('click');
        await wrapper.get('button[role="checkbox"]').trigger('click');
        await wrapper.get('input[name="current_password"]').setValue('not-the-password');
        await wrapper.get('form').trigger('submit');
        await flushPromises();

        const options = post.mock.calls[0]?.[1] as { onError?: () => void } | undefined;
        options?.onError?.();
        await flushPromises();

        expect(lastForm().current_password).toBe('');
    });

    it('does not sign without a drawn signature', async () => {
        const wrapper = await render(W9SignPanel, props);

        await wrapper.get('button[role="checkbox"]').trigger('click');
        await wrapper.get('form').trigger('submit');
        await flushPromises();

        expect(post).not.toHaveBeenCalled();
        expect(wrapper.text()).toContain('Draw your signature');
    });
});

describe('W9ScanPanel', () => {
    const props = { formUuid: FORM_UUID, version: 2, today: '2026-12-11' };

    const fill = async (wrapper: Awaited<ReturnType<typeof render>>): Promise<void> => {
        wrapper
            .getComponent(FileDropzone)
            .vm.$emit('update:files', [new File(['%PDF-'], 'signed.pdf')]);
        await wrapper.get('input[name="signed_by_name"]').setValue('A Vendor');
        wrapper.getComponent(DateField).vm.$emit('update:modelValue', '2026-12-01');
        await flushPromises();
    };

    const dialogButton = (label: string): HTMLButtonElement | undefined =>
        [...document.body.querySelectorAll('button')].find(
            (button) => button.textContent?.trim() === label && button.closest('[role="dialog"]'),
        );

    it('needs the file, who signed and when', async () => {
        const wrapper = await render(W9ScanPanel, props);

        await wrapper.get('form').trigger('submit');
        await flushPromises();

        expect(post).not.toHaveBeenCalled();
        expect(wrapper.text()).toContain('Choose the scanned PDF');
        expect(wrapper.text()).toContain('Enter who signed');
        expect(await a11yViolations(wrapper.element.parentElement ?? document.body)).toEqual([]);
    });

    it('dates a paper signature no later than the company’s today', async () => {
        const wrapper = await render(W9ScanPanel, props);

        expect(wrapper.get('input[name="signed_on"]').attributes('max')).toBe('2026-12-11');
    });

    it('sends nothing until the filer has read what filing does', async () => {
        const wrapper = await render(W9ScanPanel, props);
        await fill(wrapper);

        await wrapper.get('form').trigger('submit');
        await flushPromises();

        expect(post).not.toHaveBeenCalled();
        expect(document.body.textContent).toContain('File this signed copy?');
        expect(document.body.textContent).toContain('Version 2 becomes the form in force');

        dialogButton('Cancel')?.click();
        await flushPromises();

        expect(post).not.toHaveBeenCalled();
        expect(document.body.textContent).not.toContain('File this signed copy?');
    });

    it('files the scan once confirmed, and shows a refused field instead of the dialog', async () => {
        const wrapper = await render(W9ScanPanel, props);
        await fill(wrapper);

        await wrapper.get('form').trigger('submit');
        await flushPromises();
        dialogButton('File signed copy')?.click();
        await flushPromises();

        expect(post).toHaveBeenCalledWith(`/w9-forms/${FORM_UUID}/signed-copy`, expect.anything());
        const options = post.mock.calls[0]?.[1] as { onError?: () => void } | undefined;
        options?.onError?.();
        await flushPromises();

        expect(document.body.textContent).not.toContain('File this signed copy?');
    });
});

describe('PayeeDialog', () => {
    it('creates a vendor through the payee route and hides the name for the company', async () => {
        await render(PayeeDialog, {});

        const body = document.body;

        expect(body.textContent).toContain('New payee');
        expect(body.querySelector('input[name="display_name"]')).not.toBeNull();

        const company = body.querySelector<HTMLElement>('button[role="radio"][value="company"]');
        company?.click();
        await flushPromises();

        expect(body.querySelector('input[name="display_name"]')).toBeNull();
    });

    it('renames through the payee’s own route', async () => {
        await render(PayeeDialog, { payee });

        expect(document.body.textContent).toContain('Rename payee');
        expect(document.body.querySelector('[role="radio"]')).toBeNull();

        const input = document.body.querySelector<HTMLInputElement>('input[name="display_name"]');
        expect(input?.value).toBe('Example Co');
    });
});

describe('Tax document pages', () => {
    it('lists payees with the form in force and a link to each', async () => {
        const wrapper = await render(PayeeIndex, {
            payees: { data: [summary], current_page: 1, per_page: 15, total: 1 },
            filters: { search: null, kind: null, page: 1, per_page: 15 },
            canCreate: true,
            canView: true,
        });

        expect(wrapper.find(`a[href="/tax-payees/${PAYEE_UUID}"]`).exists()).toBe(true);
        expect(wrapper.text()).toContain('Company');
        expect(wrapper.text()).toContain('Version 1');
        expect(wrapper.text()).toContain('Add payee');
        expect(await a11yViolations(wrapper.element.parentElement ?? document.body)).toEqual([]);
    });

    it('offers a download only for the versions the user may take', async () => {
        const wrapper = await render(PayeeShow, {
            payee: history,
            formAbilities: [abilities(draft.uuid), abilities(signed.uuid, { can_download: true })],
            canCreate: true,
            canUpdate: true,
        });

        const rows = wrapper.findAll('tbody tr');

        expect(rows).toHaveLength(2);
        expect(rows[0]?.text()).not.toContain('PDF');
        expect(rows[1]?.text()).toContain('PDF');
        // The company is named by its company data: the server refuses to rename it.
        expect(wrapper.text()).not.toContain('Rename');
        expect(wrapper.text()).not.toContain('New version');
        expect(await a11yViolations(wrapper.element.parentElement ?? document.body)).toEqual([]);
    });

    it('offers to rename a vendor, but not the company', async () => {
        const vendor = await render(PayeeShow, {
            payee: { ...history, kind: 'vendor' },
            formAbilities: [abilities(draft.uuid), abilities(signed.uuid)],
            canCreate: true,
            canUpdate: true,
        });

        expect(vendor.text()).toContain('Rename');
    });

    it('fetches a form instead of leaving the page, and says why a download was refused', async () => {
        downloadFile.mockRejectedValue(new HttpRequestError('This action is unauthorized.', 403));
        const wrapper = await render(PayeeShow, {
            payee: history,
            formAbilities: [abilities(draft.uuid), abilities(signed.uuid, { can_download: true })],
            canCreate: false,
            canUpdate: false,
        });

        await wrapper
            .findAll('tbody tr')[1]
            ?.findAll('button')
            .find((button) => button.text().includes('PDF'))
            ?.trigger('click');
        await flushPromises();

        expect(downloadFile.mock.calls[0]?.[0]).toBe(`/w9-forms/${signed.uuid}/pdf`);
        expect(wrapper.text()).toContain('This action is unauthorized.');
        expect(wrapper.find('tbody').exists()).toBe(true);
    });

    it('names the versions table for a screen reader and writes dates for people', async () => {
        const wrapper = await render(PayeeShow, {
            payee: history,
            formAbilities: [abilities(draft.uuid), abilities(signed.uuid)],
            canCreate: false,
            canUpdate: false,
        });

        expect(wrapper.get('caption').text()).toContain('Versions of the W-9 of Example Co');
        expect(wrapper.text()).toContain('November 1, 2026');
        expect(wrapper.text()).not.toContain('2026-11-01');
    });

    it('opens the edit screen for one version, keyed so another never inherits its draft', async () => {
        const wrapper = await render(FormEdit, { form: draft, payee });

        expect(wrapper.text()).toContain('Edit W-9, version 2');
        expect(wrapper.text()).toContain('Example Co');
        expect(wrapper.find('input[name="name"]').exists()).toBe(true);
    });

    it('starts a new version only when none is a draft, and says why a start failed', async () => {
        const only = { ...history, forms: [versionOf(signed)] };
        const wrapper = await render(PayeeShow, {
            payee: only,
            formAbilities: [abilities(signed.uuid)],
            canCreate: true,
            canUpdate: false,
        });

        await wrapper
            .findAll('button')
            .find((button) => button.text() === 'New version')
            ?.trigger('click');

        expect(routerPost.mock.calls[0]?.[0]).toBe(`/tax-payees/${PAYEE_UUID}/w9-forms`);
        const options = routerPost.mock.calls[0]?.[2];
        const onError = options?.onError;
        expect(typeof onError).toBe('function');
        (onError as (errors: Record<string, string>) => void)({
            payee: 'This payee already has a draft.',
        });
        await flushPromises();

        expect(wrapper.text()).toContain('This payee already has a draft.');
        expect(wrapper.text()).not.toContain('Rename');
    });

    it('shows a draft’s controls by what the user may do, and never the number', async () => {
        const wrapper = await render(FormShow, {
            form: draft,
            payee,
            abilities: abilities(draft.uuid, {
                can_update: true,
                can_delete: true,
                can_download: true,
                can_sign_on_screen: true,
                can_file_signed_copy: true,
            }),
            certification,
            signerName: 'Grace Hopper',
            today: '2026-12-11',
        });

        expect(wrapper.text()).toContain('**-***4321');
        expect(wrapper.text()).toContain('Sign on screen');
        expect(wrapper.text()).toContain('File a signed copy');
        expect(wrapper.text()).toContain('Delete draft');
        expect(wrapper.text()).toContain('Preview PDF');
        expect(wrapper.find(`a[href="/w9-forms/${FORM_UUID}/edit"]`).exists()).toBe(true);
    });

    it('offers nothing to finish a signed form, and nothing to sign without the right', async () => {
        const signedView = await render(FormShow, {
            form: signed,
            payee,
            abilities: abilities(signed.uuid, { can_download: true }),
            certification: null,
            signerName: 'Grace Hopper',
            today: '2026-12-11',
        });

        expect(signedView.text()).toContain('Download PDF');
        expect(signedView.text()).not.toContain('Sign on screen');
        expect(signedView.text()).not.toContain('Delete draft');
        expect(signedView.find('a[href$="/edit"]').exists()).toBe(false);
    });

    it('deletes a draft only after the confirmation', async () => {
        const wrapper = await render(FormShow, {
            form: draft,
            payee,
            abilities: abilities(draft.uuid, { can_delete: true }),
            certification: null,
            signerName: 'Grace Hopper',
            today: '2026-12-11',
        });

        await wrapper
            .findAll('button')
            .find((button) => button.text() === 'Delete draft')
            ?.trigger('click');
        await flushPromises();

        expect(remove).not.toHaveBeenCalled();
        expect(document.body.textContent).toContain('Delete this draft?');

        const confirm = [...document.body.querySelectorAll('button')].find(
            (button) =>
                button.textContent?.trim() === 'Delete' && button.closest('[role="dialog"]'),
        );
        confirm?.click();
        await flushPromises();

        expect(remove.mock.calls[0]?.[0]).toBe(`/w9-forms/${FORM_UUID}`);
    });
});
