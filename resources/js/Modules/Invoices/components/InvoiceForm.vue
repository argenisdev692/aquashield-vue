<script setup lang="ts">
/** The draft form: a new invoice of an approved estimate, or an edit of a draft. */
import { computed, shallowRef, useTemplateRef } from 'vue';
import { router } from '@inertiajs/vue3';
import DateField from '@/Components/Forms/DateField.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import StickyFormBar from '@/Components/Forms/StickyFormBar.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import UnsavedChangesDialog from '@/Components/Forms/UnsavedChangesDialog.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/ui/card';
import {
    useFocusOnRejection,
    useUnsavedChangesWarning,
    useZodForm,
    type FormErrorMap,
} from '@/lib/forms';
import { formFailureHandlers } from '@/lib/inertia-errors';
import { useNavigationGuard } from '@/lib/leave-guard';
import TotalsSummary, { type TotalsRow } from '@/Modules/Estimates/components/TotalsSummary.vue';
import { moneyFromCents } from '@/Modules/Estimates/definitions';
import { invoiceUrl, type InvoiceDetail } from '../definitions';
import {
    draftInvoiceForm,
    invoicePayload,
    invoiceSchema,
    invoiceTotals,
    newIdempotencyKey,
    newInvoiceForm,
    type InvoiceFormData,
} from '../schemas/invoice';
import InvoiceLines from './InvoiceLines.vue';

/* Two roots (form and dialog). */
defineOptions({ inheritAttrs: false });

/** Either the draft being edited, or the claim and approved estimate a new invoice bills. */
type Subject =
    { invoice: InvoiceDetail } | { source: Modules.Invoices.Data.InvoiceSourceData; today: string };

const { subject } = defineProps<{ subject: Subject }>();
/** Start again from the newest version of the draft. */
const emit = defineEmits<{ reload: [] }>();

const LABELS: Record<string, string> = {
    claim_uuid: 'Claim',
    estimate_uuid: 'Estimate',
    invoice_date: 'Invoice date',
    bill_to_name: 'Bill to',
    bill_to_address: 'Billing address',
    bill_to_phone: 'Phone',
    bill_to_email: 'Email',
    date_received: 'Date received',
    date_inspected: 'Date inspected',
    date_entered: 'Date entered',
    price_list_code: 'Price list',
    notes: 'Note to the customer',
    overhead_percent: 'Overhead',
    profit_percent: 'Profit',
    tax_percent: 'Tax',
    amount_paid: 'Amount paid',
    items: 'Lines',
    status: 'Status',
    updated_at: 'Invoice',
};

const LINE_LABELS: Record<string, string> = {
    service_date: 'service date',
    service_name: 'item',
    description: 'description',
    unit: 'unit',
    quantity: 'quantity',
    rate: 'rate',
};

/** "items.2.rate" reads as "Line 3 rate". */
const labelOf = (key: string): string => {
    const [root, index, field] = key.split('.');

    return root === 'items' && field !== undefined
        ? `Line ${Number(index) + 1} ${LINE_LABELS[field] ?? field}`
        : (LABELS[key] ?? key);
};

/* Read once; the pages key this component. */
const opened = subject;
const editing = 'invoice' in opened;
/** The version the typing started from. A newer one is reported, never taken over it. */
const seenAt = editing ? opened.invoice.summary.updated_at : null;
const stale = computed(() => 'invoice' in subject && subject.invoice.summary.updated_at !== seenAt);
/** One per screen: submitting again after a lost answer finds the invoice it already made. */
const idempotencyKey = newIdempotencyKey();

const {
    form,
    errors,
    nestedErrors,
    fieldError,
    submit,
    submitAttempts,
    touch,
    setField,
    setFieldAt,
} = useZodForm<InvoiceFormData>({
    initial: editing
        ? draftInvoiceForm(opened.invoice)
        : newInvoiceForm(opened.source, opened.today),
    schema: invoiceSchema,
});

useUnsavedChangesWarning(() => form.isDirty);
const guard = useNavigationGuard(() => form.isDirty);

const submitError = shallowRef<string | null>(null);
const alerts = useTemplateRef<HTMLElement>('alerts');
useFocusOnRejection(
    () => form.processing,
    () => alerts.value,
);

const summaryErrors = computed<FormErrorMap>(() => {
    const { items, updated_at: conflict, ...rest } = errors.value;
    const nested = nestedErrors.value;

    return {
        ...rest,
        // The conflict has its own message below, with the way out of it.
        ...(conflict !== undefined && !stale.value && { updated_at: conflict }),
        // A line's own message replaces the general "Lines" one.
        ...(items !== undefined && Object.keys(nested).length === 0 && { items }),
        ...nested,
    };
});
const summaryLabels = computed(() =>
    Object.fromEntries(Object.keys(summaryErrors.value).map((key) => [key, labelOf(key)])),
);

const totals = computed(() => invoiceTotals(form));
const totalRows = computed<TotalsRow[]>(() => [
    { label: 'Subtotal', value: moneyFromCents(totals.value.subtotal) },
    { label: 'Overhead', value: moneyFromCents(totals.value.overhead) },
    { label: 'Profit', value: moneyFromCents(totals.value.profit) },
    { label: 'Tax', value: moneyFromCents(totals.value.tax) },
    { label: 'Total', value: moneyFromCents(totals.value.total), strong: true },
    { label: 'Paid', value: moneyFromCents(totals.value.paid) },
    { label: 'Balance due', value: moneyFromCents(totals.value.balanceDue), strong: true },
]);
const summary = computed(
    () =>
        `${form.items.length} ${form.items.length === 1 ? 'line' : 'lines'} · ${moneyFromCents(totals.value.total)}`,
);

type DateKey = 'invoice_date' | 'date_received' | 'date_inspected' | 'date_entered';
type TextKey = Exclude<keyof InvoiceFormData, 'items' | DateKey>;

const common = (key: TextKey | DateKey) => ({
    name: key,
    error: errors.value[key],
    disabled: form.processing,
    onBlur: () => touch(key),
});

const field = (key: TextKey) => ({
    ...common(key),
    modelValue: form[key],
    'onUpdate:modelValue': (value: string) => setField(key, value),
});

const date = (key: DateKey) => ({
    ...common(key),
    modelValue: form[key] || null,
    'onUpdate:modelValue': (value: string | null) => setField(key, value ?? ''),
});

const changeLines = (items: InvoiceFormData['items'], changed?: readonly string[]): void => {
    if (changed === undefined) {
        setField('items', items);

        return;
    }

    setFieldAt('items', items, changed);
};

const onSubmit = (): void => {
    submit(() => {
        submitError.value = null;

        // A 422 fills the fields. Anything else keeps the draft and says why.
        const options = {
            preserveScroll: true,
            preserveState: 'errors' as const,
            ...formFailureHandlers((message) => {
                submitError.value = message;
            }),
        };

        if ('invoice' in opened) {
            form.transform((data) => invoicePayload(data, { updated_at: seenAt })).put(
                invoiceUrl(opened.invoice.summary.uuid),
                options,
            );

            return;
        }

        form.transform((data) =>
            invoicePayload(data, {
                claim_uuid: opened.source.claim_uuid,
                estimate_uuid: opened.source.estimate_uuid,
                idempotency_key: idempotencyKey,
            }),
        ).post(invoiceUrl(), options);
    });
};

const cancel = (): void =>
    void router.visit(invoiceUrl('invoice' in opened ? opened.invoice.summary.uuid : undefined));
</script>

<template>
    <form
        class="flex w-full flex-col gap-6"
        novalidate
        :inert="form.processing"
        @submit.prevent="onSubmit"
    >
        <div ref="alerts" class="flex flex-col gap-3 empty:hidden">
            <FormAlert :message="submitError" />
            <div v-if="stale" class="flex flex-col items-start gap-2">
                <FormAlert
                    message="Someone else saved this invoice after you opened it. Your changes are still here, but they cannot be saved over theirs."
                />
                <Button variant="outline" @click="emit('reload')">
                    Discard mine and load their version
                </Button>
            </div>
            <FormErrorSummary
                :errors="summaryErrors"
                :labels="summaryLabels"
                :submit-attempts="submitAttempts"
            />
        </div>

        <Card>
            <CardHeader>
                <CardTitle>Bill to</CardTitle>
            </CardHeader>
            <CardContent class="grid gap-5 lg:grid-cols-2">
                <TextField v-bind="field('bill_to_name')" label="Name" required maxlength="255" />
                <TextField
                    v-bind="field('bill_to_address')"
                    label="Billing address"
                    required
                    maxlength="1000"
                />
                <TextField
                    v-bind="field('bill_to_phone')"
                    label="Phone"
                    type="tel"
                    maxlength="20"
                />
                <TextField
                    v-bind="field('bill_to_email')"
                    label="Email"
                    type="email"
                    maxlength="255"
                />
            </CardContent>
        </Card>

        <Card>
            <CardHeader>
                <CardTitle>Invoice details</CardTitle>
            </CardHeader>
            <CardContent class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                <DateField v-bind="date('invoice_date')" label="Invoice date" required />
                <DateField v-bind="date('date_received')" label="Date received" />
                <DateField v-bind="date('date_inspected')" label="Date inspected" />
                <DateField v-bind="date('date_entered')" label="Date entered" />
                <TextField v-bind="field('price_list_code')" label="Price list" maxlength="50" />
            </CardContent>
        </Card>

        <Card>
            <CardHeader>
                <CardTitle>Lines</CardTitle>
            </CardHeader>
            <CardContent>
                <InvoiceLines
                    :lines="form.items"
                    :error-for="fieldError"
                    :disabled="form.processing"
                    @change="changeLines"
                />
            </CardContent>
        </Card>

        <Card>
            <CardHeader>
                <CardTitle>Totals</CardTitle>
            </CardHeader>
            <CardContent class="flex flex-col gap-5">
                <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                    <TextField
                        v-bind="field('overhead_percent')"
                        label="Overhead %"
                        inputmode="decimal"
                    />
                    <TextField
                        v-bind="field('profit_percent')"
                        label="Profit %"
                        inputmode="decimal"
                    />
                    <TextField
                        v-bind="field('tax_percent')"
                        label="Tax %"
                        inputmode="decimal"
                        hint="Taxable lines only."
                    />
                    <TextField
                        v-bind="field('amount_paid')"
                        label="Amount paid"
                        inputmode="decimal"
                        hint="Already received, such as a deposit."
                    />
                </div>
                <TextareaField
                    v-bind="field('notes')"
                    label="Note to the customer"
                    :rows="3"
                    maxlength="5000"
                />
                <TotalsSummary :rows="totalRows" />
            </CardContent>
        </Card>

        <!-- A new invoice starts as a copy of the estimate: billing it unchanged is normal. -->
        <StickyFormBar
            :summary="summary"
            :is-dirty="form.isDirty"
            :processing="form.processing"
            :submit-label="editing ? 'Save changes' : 'Create invoice'"
            :allow-clean-submit="!editing"
            cancel-label="Cancel"
            :idle-label="editing ? 'Draft loaded' : 'New draft'"
            idle-tone="neutral"
            :processing-label="editing ? 'Saving…' : 'Creating…'"
            @cancel="cancel"
        />
    </form>

    <UnsavedChangesDialog :guard="guard" />
</template>
