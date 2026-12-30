// @vitest-environment jsdom
import '@/test/observers';
import { enableAutoUnmount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { a11yViolations } from '@/test/a11y';
import { submitted } from '@/test/inertiaDouble';
import {
    all,
    button,
    click,
    dialog,
    field,
    query,
    renderPage,
    settle,
    submitForm,
    textOf,
    type,
} from '@/test/screen';

vi.mock('@inertiajs/vue3', async (importOriginal) =>
    (await import('@/test/inertiaDouble')).inertiaDouble(await importOriginal()),
);

import InvoicesCreate from '@/Pages/Invoices/Create.vue';
import InvoicesEdit from '@/Pages/Invoices/Edit.vue';
import InvoicesIndex from '@/Pages/Invoices/Index.vue';
import InvoicesShow from '@/Pages/Invoices/Show.vue';
import {
    draftInvoiceForm,
    invoicePayload,
    invoiceSchema,
    invoiceTotals,
    newIdempotencyKey,
    newInvoiceForm,
} from './schemas/invoice';

const source: Modules.Invoices.Data.InvoiceSourceData = {
    claim_uuid: '0192f0c0-0000-7000-8000-0000000000c1',
    claim_reference: 'CLM-100',
    estimate_uuid: '0192f0c0-0000-7000-8000-0000000000e1',
    estimates: [
        {
            uuid: '0192f0c0-0000-7000-8000-0000000000e1',
            number: 'CLM-100-E1',
            type: 'mitigation',
            total: '187.00',
        },
    ],
    bill_to_name: 'Rosa Delgado',
    bill_to_address: '1 Main St, Houston TX',
    bill_to_phone: null,
    bill_to_email: null,
    overhead_percent: '10.00',
    profit_percent: '10.00',
    tax_percent: '7.00',
    items: [
        {
            service_name: 'Drywall',
            description: null,
            unit: 'SF',
            quantity: '100.00',
            rate: '1.00',
            taxable: true,
        },
        {
            service_name: 'Labor',
            description: null,
            unit: 'HR',
            quantity: '2.00',
            rate: '25.00',
            taxable: false,
        },
    ],
};

const detail: Modules.Invoices.Data.InvoiceDetailData = {
    summary: {
        uuid: '0192f0c0-0000-7000-8000-000000000001',
        number: 'INV-0001',
        status: 'sent',
        claim_uuid: source.claim_uuid,
        claim_reference: 'CLM-100',
        bill_to_name: 'Rosa Delgado',
        property_address: '1 Main St, Houston TX',
        estimate_uuid: source.estimate_uuid,
        estimate_number: 'CLM-100-E1',
        invoice_date: '2026-12-21',
        total: '187.00',
        amount_paid: '25.00',
        balance_due: '162.00',
        created_by: 'Ana Ruiz',
        created_at: '2026-12-21T10:00:00+00:00',
        updated_at: '2026-12-21T10:00:00+00:00',
        deleted_at: null,
    },
    bill_to_address: '1 Main St, Houston TX',
    bill_to_phone: null,
    bill_to_email: null,
    claim_number: 'C-9',
    policy_number: 'P-9',
    insurance_company: null,
    date_of_loss: '2026-11-01',
    type_of_loss: 'Water',
    date_received: null,
    date_inspected: null,
    date_entered: null,
    price_list_code: null,
    notes: null,
    overhead_percent: '10.00',
    profit_percent: '10.00',
    tax_percent: '7.00',
    subtotal: '150.00',
    overhead: '15.00',
    profit: '15.00',
    tax: '7.00',
    sent_at: '2026-12-21T11:00:00+00:00',
    paid_at: null,
    items: [],
};

const showProps = {
    invoice: detail,
    canUpdate: false,
    canSend: false,
    canReopen: false,
    canPay: false,
    canCancel: false,
    canDelete: false,
    canRestore: false,
    canViewClaim: false,
    canViewEstimate: false,
};

const createProps = {
    claim: { value: source.claim_uuid, label: 'CLM-100' },
    claimNotReady: false,
    source,
    today: '2026-12-21',
};

const draft = { ...detail, summary: { ...detail.summary, status: 'draft' } };

const indexProps = {
    invoices: { data: [detail.summary], current_page: 1, per_page: 15, total: 1 },
    filters: {
        search: null,
        trashed: false,
        sort: '-created_at',
        page: 1,
        perPage: 15,
        status: null,
        claim: null,
        dateFrom: null,
        dateTo: null,
    },
    canCreate: true,
    canView: true,
    canUpdate: true,
    canDelete: true,
    canRestore: true,
    canBulkDelete: true,
    canBulkRestore: true,
    canExport: true,
};

enableAutoUnmount(afterEach);

beforeEach(() => {
    vi.clearAllMocks();
    document.body.innerHTML = '';
    Element.prototype.scrollIntoView = () => undefined;
});

describe('invoice form rules', () => {
    const valid = newInvoiceForm(source, '2026-12-21');

    it('makes a fresh version 4 UUID for each invoice it means to create', () => {
        const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
        const [first, second] = [newIdempotencyKey(), newIdempotencyKey()];

        expect(first).toMatch(uuid);
        expect(second).toMatch(uuid);
        expect(second).not.toBe(first);
    });

    it('starts from the estimate and totals it the way the estimate does', () => {
        expect(invoiceSchema.safeParse(valid).success).toBe(true);
        // 150.00 + 10% + 10% + 7% of the 100.00 taxable.
        expect(invoiceTotals(valid)).toMatchObject({ total: 18700, balanceDue: 18700 });
    });

    it('takes what was paid off the balance, and refuses more than the total', () => {
        expect(invoiceTotals({ ...valid, amount_paid: '25.50' }).balanceDue).toBe(16150);
        expect(invoiceSchema.safeParse({ ...valid, amount_paid: '187.01' }).success).toBe(false);
    });

    it('accepts an informational line of zero quantity', () => {
        const [first] = valid.items;
        const line = { ...first!, quantity: '0', rate: '80' };

        expect(invoiceSchema.safeParse({ ...valid, items: [line] }).success).toBe(true);
    });

    it('sends blanks as zero and never the row keys', () => {
        const key = newIdempotencyKey();
        const payload = invoicePayload(valid, {
            claim_uuid: source.claim_uuid,
            estimate_uuid: source.estimate_uuid,
            idempotency_key: key,
        });

        expect(payload.amount_paid).toBe('0');
        expect(payload.items[0]).not.toHaveProperty('key');
        expect(payload.estimate_uuid).toBe(source.estimate_uuid);
        expect(payload.idempotency_key).toBe(key);
        expect(invoicePayload(draftInvoiceForm(detail), { updated_at: 'seen' })).toHaveProperty(
            'updated_at',
            'seen',
        );
    });
});

describe('invoice screens', () => {
    it('shows the balance and asks before marking it paid', async () => {
        const wrapper = await renderPage(InvoicesShow, {
            ...showProps,
            canReopen: true,
            canPay: true,
            canCancel: true,
        });

        expect(wrapper.text()).toContain('$162.00');
        await click(button('Mark as paid'));
        expect(submitted).not.toHaveBeenCalled();
        expect(textOf(dialog())).toContain('Mark this invoice as paid?');

        await click(button('Mark as paid', dialog()));
        expect(submitted).toHaveBeenCalledWith(
            `/invoices/${detail.summary.uuid}/pay`,
            { updated_at: detail.summary.updated_at },
            expect.anything(),
        );
    });

    it('asks for a claim before showing a form, and says why one cannot be billed', async () => {
        const wrapper = await renderPage(InvoicesCreate, {
            ...createProps,
            claim: null,
            claimNotReady: true,
            source: null,
        });

        expect(wrapper.text()).toContain('approve one of its estimates first');
        expect(query('button', 'Create invoice')).toBeNull();
    });

    it('opens the draft filled from the estimate, with no structural violations', async () => {
        await renderPage(InvoicesCreate, createProps);

        expect(field('items.0.service_name').value).toBe('Drywall');
        expect(field('bill_to_name').value).toBe('Rosa Delgado');
        expect(await a11yViolations(document.body)).toEqual([]);
    });

    it('creates the invoice of an unchanged estimate, with the same key on a retry', async () => {
        await renderPage(InvoicesCreate, createProps);

        expect((button('Create invoice') as HTMLButtonElement).disabled).toBe(false);
        await submitForm();
        await submitForm();

        const [first, second] = submitted.mock.calls;
        const sentKey = (first?.[1] as { idempotency_key?: string } | undefined)?.idempotency_key;
        expect(sentKey).toMatch(/^[0-9a-f-]{36}$/);
        expect(first?.[0]).toBe('/invoices');
        expect(first?.[1]).toMatchObject({ estimate_uuid: source.estimate_uuid });
        expect(second?.[1]).toHaveProperty('idempotency_key', sentKey);
    });

    it('keeps what was typed when someone else saved first, until told otherwise', async () => {
        const wrapper = await renderPage(InvoicesEdit, { invoice: draft });
        await type(field('bill_to_address'), '2 My Street');

        await wrapper.setProps({
            invoice: {
                ...draft,
                bill_to_address: '9 Their Road',
                summary: { ...draft.summary, updated_at: '2026-12-21T12:00:00+00:00' },
            },
        });

        expect(field('bill_to_address').value).toBe('2 My Street');
        expect(wrapper.text()).toContain('Someone else saved this invoice');

        await click(button(/load their version/));

        expect(field('bill_to_address').value).toBe('9 Their Road');
        expect(wrapper.text()).not.toContain('Someone else saved this invoice');
    });

    it('keeps the message of one line while another is corrected', async () => {
        await renderPage(InvoicesCreate, createProps);
        await type(field('items.0.rate'), 'x');
        await type(field('items.1.rate'), 'y');
        await submitForm();
        expect(field('items.0.rate').getAttribute('aria-invalid')).toBe('true');

        await type(field('items.0.rate'), '5');

        expect(field('items.0.rate').getAttribute('aria-invalid')).toBeNull();
        expect(field('items.1.rate').getAttribute('aria-invalid')).toBe('true');
        expect(submitted).not.toHaveBeenCalled();
    });

    it('keeps focus and says what happened when lines are added, moved and removed', async () => {
        const wrapper = await renderPage(InvoicesCreate, createProps);
        const names = (): string[] =>
            (all('input[name$=".service_name"]') as HTMLInputElement[]).map((input) => input.value);
        const focused = () => document.activeElement?.getAttribute('name');

        await click(button('Add line'));
        expect(focused()).toBe('items.2.service_name');
        expect(wrapper.text()).toContain('Line 3 added.');

        await click(button('Move line 2 up'));
        expect(names()).toEqual(['Labor', 'Drywall', '']);
        expect(focused()).toBe('items.0.move-down');

        await click(button('Remove line 3'));
        expect(names()).toEqual(['Labor', 'Drywall']);
        expect(focused()).toBe('items.1.service_name');
        expect(wrapper.text()).toContain('Line 3 removed.');
    });

    it.each([
        {
            name: 'Show',
            page: InvoicesShow,
            props: {
                ...showProps,
                canUpdate: true,
                canSend: true,
                canReopen: true,
                canPay: true,
                canCancel: true,
                canDelete: true,
                canViewClaim: true,
                canViewEstimate: true,
            },
        },
        { name: 'Edit', page: InvoicesEdit, props: { invoice: draft } },
        { name: 'Index', page: InvoicesIndex, props: indexProps },
    ])('$name has no structural violations', async ({ page, props }) => {
        await renderPage(page, props);

        expect(await a11yViolations(document.body)).toEqual([]);
    });

    it('says why a PDF could not be downloaded, and stays on the invoice', async () => {
        const fetchPdf = vi
            .fn<typeof fetch>()
            .mockResolvedValue(new Response(null, { status: 429 }));
        vi.stubGlobal('fetch', fetchPdf);
        await renderPage(InvoicesShow, showProps);

        await click(button('Download PDF'));
        await settle();

        expect(all('[role="alert"]').map(textOf).join(' ')).toContain('Too many downloads');
        expect(fetchPdf.mock.calls[0]?.[0]).toBe(`/invoices/${detail.summary.uuid}/pdf`);
        vi.unstubAllGlobals();
    });
});
