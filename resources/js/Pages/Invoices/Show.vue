<script setup lang="ts">
/** One invoice: its lines, its balance and the moves its status allows. */
import { computed, shallowRef, useTemplateRef } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import {
    Ban,
    CircleDollarSign,
    Download,
    Pencil,
    RotateCcw,
    Send,
    Trash2,
    Undo2,
} from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import Breadcrumb from '@/Components/Breadcrumb.vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/ui/card';
import { Tag } from '@/Components/ui/tag';
import { formatDateTime } from '@/lib/date';
import { interruptibleWriteHandlers } from '@/lib/inertia-errors';
import { useRecordActions } from '@/lib/record-actions';
import DetailItem from '@/Modules/Customers/components/DetailItem.vue';
import TotalsSummary, { type TotalsRow } from '@/Modules/Estimates/components/TotalsSummary.vue';
import { estimateUrl, money } from '@/Modules/Estimates/definitions';
import InvoiceStatusTag from '@/Modules/Invoices/components/InvoiceStatusTag.vue';
import { useInvoicePdf } from '@/Modules/Invoices/composables/useInvoicePdf';
import { day, invoiceUrl, type InvoiceDetail } from '@/Modules/Invoices/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const {
    invoice,
    canPay,
    canCancel,
    canDelete,
    errors = undefined,
} = defineProps<{
    invoice: InvoiceDetail;
    canUpdate: boolean;
    canSend: boolean;
    canReopen: boolean;
    canPay: boolean;
    canCancel: boolean;
    canDelete: boolean;
    canRestore: boolean;
    canViewClaim: boolean;
    canViewEstimate: boolean;
    errors?: Record<string, string>;
}>();

type Decision = 'pay' | 'cancel';
type Move = 'send' | 'reopen' | Decision;

const MUTED = 'text-surface-600 dark:text-surface-300';
const LINK =
    'rounded-sm font-semibold text-aq-accent-text underline-offset-4 transition-colors duration-150 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aq-focus motion-reduce:transition-none';

/** The two moves that cannot be undone are asked twice. */
const DECISIONS = {
    pay: {
        title: 'Mark this invoice as paid?',
        description: 'The whole balance is recorded as received. This is final.',
        label: 'Mark as paid',
        variant: 'default',
    },
    cancel: {
        title: 'Cancel this invoice?',
        description: 'Nothing is owed on it afterwards. This is final.',
        label: 'Cancel invoice',
        variant: 'destructive',
    },
} as const;

const summary = computed(() => invoice.summary);
const title = computed(() => `Invoice ${summary.value.number}`);

const totalRows = computed<TotalsRow[]>(() => [
    { label: 'Subtotal', value: money(invoice.subtotal) },
    { label: `Overhead (${invoice.overhead_percent}%)`, value: money(invoice.overhead) },
    { label: `Profit (${invoice.profit_percent}%)`, value: money(invoice.profit) },
    { label: `Tax (${invoice.tax_percent}%)`, value: money(invoice.tax) },
    { label: 'Total', value: money(summary.value.total), strong: true },
    { label: 'Paid', value: money(summary.value.amount_paid) },
    { label: 'Balance due', value: money(summary.value.balance_due), strong: true },
]);

/** What the claim said when the invoice was made; it does not follow later edits. */
const claimFacts = computed(() => [
    { label: 'Insurer', value: invoice.insurance_company },
    { label: 'Claim number', value: invoice.claim_number },
    { label: 'Policy number', value: invoice.policy_number },
    { label: 'Date of loss', value: day(invoice.date_of_loss) },
    { label: 'Type of loss', value: invoice.type_of_loss },
    { label: 'Date received', value: day(invoice.date_received) },
    { label: 'Date inspected', value: day(invoice.date_inspected) },
    { label: 'Date entered', value: day(invoice.date_entered) },
    { label: 'Price list', value: invoice.price_list_code },
]);

const {
    writing,
    writeError,
    pendingDelete,
    deletePending,
    deleteError,
    askDelete,
    cancelDelete,
    confirmDelete,
    restore,
} = useRecordActions('/invoices', 'invoice');

const { pending: pdfPending, error: pdfError, download: downloadPdf } = useInvoicePdf();

const moving = shallowRef<Move | null>(null);
const moveError = shallowRef<string | null>(null);
const decision = shallowRef<Decision | null>(null);
const asked = computed(() => DECISIONS[decision.value ?? 'pay']);
const busy = computed(() => moving.value !== null || writing.value || deletePending.value);

// A move takes its own button away: focus lands on the status card.
const status = useTemplateRef<HTMLElement>('status');
const focusStatus = (): void => status.value?.focus();
const focusAfterDecision = (): HTMLElement | null => (canPay || canCancel ? null : status.value);
const focusAfterDelete = (): HTMLElement | null => (canDelete ? null : status.value);

const move = (to: Move): void => {
    if (busy.value) {
        return;
    }

    moving.value = to;
    moveError.value = null;
    router.post(
        invoiceUrl(summary.value.uuid, `/${to}`),
        // The version on screen: a newer one is refused, not overwritten.
        { updated_at: summary.value.updated_at },
        {
            preserveScroll: true,
            ...interruptibleWriteHandlers((message) => {
                moveError.value = message;
            }),
            onSuccess: () => {
                decision.value = null;
                focusStatus();
            },
            // The refusal is in the page's errors, shown above the card.
            onError: () => {
                decision.value = null;
            },
            onFinish: () => {
                moving.value = null;
            },
        },
    );
};

const ask = (next: Decision): void => {
    moveError.value = null;
    decision.value = next;
};

const confirmDecision = (): void => {
    if (decision.value !== null) {
        move(decision.value);
    }
};

const restoreAndFocus = (): void => {
    focusStatus();
    restore(summary.value.uuid);
};

/** An open decision dialog reports its own failure: one alert, not two. */
const alert = computed(() =>
    decision.value === null
        ? (moveError.value ?? writeError.value ?? errors?.status ?? errors?.updated_at ?? null)
        : null,
);
</script>

<template>
    <Head :title="title" />
    <Breadcrumb :trail="[{ label: 'Invoices', href: invoiceUrl() }, { label: summary.number }]" />
    <PageHeader :title="title">
        <template #actions>
            <Button v-if="canUpdate" as-child>
                <Link :href="invoiceUrl(summary.uuid, '/edit')">
                    <Pencil class="size-4" aria-hidden="true" />
                    Edit
                </Link>
            </Button>
            <Button v-if="canSend" variant="outline" :disabled="busy" @click="move('send')">
                <Send class="size-4" aria-hidden="true" />
                {{ moving === 'send' ? 'Sending…' : 'Mark as sent' }}
            </Button>
            <Button v-if="canPay" :disabled="busy" @click="ask('pay')">
                <CircleDollarSign class="size-4" aria-hidden="true" />
                Mark as paid
            </Button>
            <Button v-if="canReopen" variant="outline" :disabled="busy" @click="move('reopen')">
                <Undo2 class="size-4" aria-hidden="true" />
                {{ moving === 'reopen' ? 'Reopening…' : 'Reopen as draft' }}
            </Button>
            <Button v-if="canCancel" variant="outline" :disabled="busy" @click="ask('cancel')">
                <Ban class="size-4" aria-hidden="true" />
                Cancel invoice
            </Button>
            <!-- Not `disabled` while it works: that would drop the focus it holds. -->
            <Button
                v-if="summary.deleted_at === null"
                variant="outline"
                :aria-disabled="pdfPending || undefined"
                :aria-busy="pdfPending || undefined"
                @click="downloadPdf(summary.uuid, summary.number)"
            >
                <Download class="size-4" aria-hidden="true" />
                {{ pdfPending ? 'Preparing PDF…' : 'Download PDF' }}
            </Button>
            <Button v-if="canRestore" :disabled="busy" @click="restoreAndFocus">
                <RotateCcw class="size-4" aria-hidden="true" />
                Restore
            </Button>
            <Button
                v-if="canDelete"
                variant="ghost"
                :disabled="busy"
                @click="askDelete({ uuid: summary.uuid, name: summary.number })"
            >
                <Trash2 class="text-aq-danger-strong size-4" aria-hidden="true" />
                Delete
            </Button>
        </template>
    </PageHeader>

    <div class="mt-6 flex flex-col gap-4">
        <FormAlert :message="alert" />
        <FormAlert :message="pdfError" />

        <section
            ref="status"
            tabindex="-1"
            aria-label="Invoice details"
            class="focus-visible:outline-aq-focus rounded-xl transition-shadow duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
        >
            <Card>
                <CardHeader>
                    <CardTitle class="flex flex-wrap items-center gap-2">
                        {{ summary.bill_to_name }}
                        <InvoiceStatusTag :status="summary.status" />
                        <Tag
                            v-if="summary.deleted_at !== null"
                            variant="destructive"
                            class="tracking-normal normal-case"
                        >
                            Deleted
                        </Tag>
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    <dl class="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                        <DetailItem label="Claim">
                            <Link
                                v-if="canViewClaim"
                                :href="`/claims/${summary.claim_uuid}`"
                                :class="LINK"
                            >
                                {{ summary.claim_reference }}
                            </Link>
                            <template v-else>{{ summary.claim_reference }}</template>
                        </DetailItem>
                        <DetailItem label="Estimate">
                            <Link
                                v-if="canViewEstimate"
                                :href="estimateUrl(summary.estimate_uuid)"
                                :class="LINK"
                            >
                                {{ summary.estimate_number }}
                            </Link>
                            <template v-else>{{ summary.estimate_number }}</template>
                        </DetailItem>
                        <DetailItem label="Invoice date" :value="day(summary.invoice_date)" />
                        <DetailItem label="Property" :value="summary.property_address" />
                        <DetailItem label="Billing address" :value="invoice.bill_to_address" />
                        <DetailItem label="Phone" :value="invoice.bill_to_phone" />
                        <DetailItem label="Email" :value="invoice.bill_to_email" />
                        <DetailItem
                            label="Created"
                            :value="`${formatDateTime(summary.created_at) || '—'} by ${summary.created_by}`"
                        />
                        <DetailItem
                            v-if="invoice.sent_at !== null"
                            label="Sent"
                            :value="formatDateTime(invoice.sent_at)"
                        />
                        <DetailItem
                            v-if="invoice.paid_at !== null"
                            label="Paid"
                            :value="formatDateTime(invoice.paid_at)"
                        />
                    </dl>
                </CardContent>
            </Card>
        </section>

        <Card>
            <CardHeader>
                <CardTitle>Claim at invoicing</CardTitle>
            </CardHeader>
            <CardContent>
                <dl class="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                    <DetailItem
                        v-for="fact in claimFacts"
                        :key="fact.label"
                        :label="fact.label"
                        :value="fact.value"
                    />
                </dl>
            </CardContent>
        </Card>

        <Card>
            <CardHeader>
                <CardTitle>Lines</CardTitle>
            </CardHeader>
            <CardContent class="flex flex-col gap-5">
                <p v-if="invoice.items.length === 0" :class="['text-sm', MUTED]">No lines yet.</p>
                <!-- A wide table scrolls; a keyboard has to reach the scroller. -->
                <section
                    v-else
                    tabindex="0"
                    aria-label="Invoice lines"
                    class="focus-visible:outline-aq-focus overflow-x-auto rounded-sm transition-shadow duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                >
                    <table class="w-full min-w-xl text-sm tabular-nums">
                        <thead>
                            <tr :class="['text-xs', MUTED]">
                                <th scope="col" class="py-2 text-left font-semibold">
                                    Product or service
                                </th>
                                <th scope="col" class="px-3 py-2 text-left font-semibold">Date</th>
                                <th scope="col" class="px-3 py-2 text-right font-semibold">
                                    Quantity
                                </th>
                                <th scope="col" class="px-3 py-2 text-right font-semibold">Rate</th>
                                <th scope="col" class="py-2 text-right font-semibold">Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr
                                v-for="item in invoice.items"
                                :key="item.uuid"
                                class="border-aq-content-line border-t align-top"
                            >
                                <th scope="row" class="py-2 text-left font-medium">
                                    {{ item.service_name }}
                                    <span v-if="item.taxable" :class="['ms-2 text-xs', MUTED]">
                                        Taxable
                                    </span>
                                    <span
                                        v-if="item.description !== null"
                                        :class="[
                                            'block text-xs font-normal whitespace-pre-line',
                                            MUTED,
                                        ]"
                                        >{{ item.description }}</span
                                    >
                                </th>
                                <td class="px-3 py-2 whitespace-nowrap">
                                    {{ day(item.service_date ?? summary.invoice_date) }}
                                </td>
                                <td class="px-3 py-2 text-right whitespace-nowrap">
                                    {{ item.quantity }} {{ item.unit }}
                                </td>
                                <td class="px-3 py-2 text-right">{{ money(item.rate) }}</td>
                                <td class="py-2 text-right font-semibold">
                                    {{ money(item.amount) }}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </section>

                <TotalsSummary :rows="totalRows" />

                <div v-if="invoice.notes !== null">
                    <h3 :class="['text-xs font-medium', MUTED]">Note to the customer</h3>
                    <p class="mt-1 text-sm wrap-anywhere whitespace-pre-line">
                        {{ invoice.notes }}
                    </p>
                </div>
            </CardContent>
        </Card>
    </div>

    <CrudDialog
        :open="decision !== null"
        :title="asked.title"
        :description="asked.description"
        :confirm-label="asked.label"
        :confirm-variant="asked.variant"
        :loading="moving !== null"
        :error="moveError"
        :final-focus="focusAfterDecision"
        @update:open="(open) => !open && (decision = null)"
        @confirm="confirmDecision"
    >
        <p :class="['text-sm', MUTED]">
            {{ summary.number }} · balance {{ money(summary.balance_due) }}
        </p>
    </CrudDialog>

    <CrudDialog
        :open="pendingDelete !== null"
        title="Delete invoice?"
        description="The invoice is soft-deleted and can be restored later."
        confirm-label="Delete"
        confirm-variant="destructive"
        :loading="deletePending"
        :error="deleteError"
        :final-focus="focusAfterDelete"
        @update:open="(open) => !open && cancelDelete()"
        @confirm="confirmDelete"
    >
        <p :class="['text-sm', MUTED]">{{ pendingDelete?.name }}</p>
    </CrudDialog>
</template>
