<script setup lang="ts">
/** One estimate: its lines, its totals and the moves its status allows. */
import { computed, shallowRef, useTemplateRef } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import { Check, Download, FilePlus2, Pencil, RotateCcw, Send, Trash2, Undo2, X } from '@lucide/vue';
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
import EstimateStatusTag from '@/Modules/Estimates/components/EstimateStatusTag.vue';
import TotalsSummary, { type TotalsRow } from '@/Modules/Estimates/components/TotalsSummary.vue';
import {
    estimateUrl,
    money,
    typeLabel,
    type EstimateDetail,
} from '@/Modules/Estimates/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const {
    estimate,
    canDecide,
    canDelete,
    errors = undefined,
} = defineProps<{
    estimate: EstimateDetail;
    canUpdate: boolean;
    canSend: boolean;
    canReopen: boolean;
    /** Approve or reject a sent estimate. */
    canDecide: boolean;
    canDelete: boolean;
    canRestore: boolean;
    canSupplement: boolean;
    canViewClaim: boolean;
    errors?: Record<string, string>;
}>();

type Decision = 'approve' | 'reject';
type Move = 'send' | 'reopen' | Decision;
type Item = EstimateDetail['items'][number];

const MUTED = 'text-surface-600 dark:text-surface-300';
const LINK =
    'rounded-sm font-semibold text-aq-accent-text underline-offset-4 transition-colors duration-150 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aq-focus motion-reduce:transition-none';

/** The two decisions that are asked twice. */
const DECISIONS = {
    approve: {
        title: 'Approve this estimate?',
        description: 'Approval is final. Later work goes in a supplement.',
        label: 'Approve',
        variant: 'default',
    },
    reject: {
        title: 'Reject this estimate?',
        description: 'It can be reopened as a draft afterwards.',
        label: 'Reject',
        variant: 'destructive',
    },
} as const;

const summary = computed(() => estimate.summary);
const title = computed(() => `Estimate ${summary.value.number}`);

/** Consecutive lines of one section, in their order. */
const sections = computed(() => {
    const groups: { name: string | null; items: Item[] }[] = [];

    for (const item of estimate.items) {
        const last = groups.at(-1);

        if (last !== undefined && last.name === item.section) {
            last.items.push(item);
        } else {
            groups.push({ name: item.section, items: [item] });
        }
    }

    return groups;
});

const totalRows = computed<TotalsRow[]>(() => [
    { label: 'Subtotal', value: money(estimate.subtotal) },
    { label: `Overhead (${estimate.overhead_percent}%)`, value: money(estimate.overhead) },
    { label: `Profit (${estimate.profit_percent}%)`, value: money(estimate.profit) },
    { label: `Tax (${estimate.tax_percent}%)`, value: money(estimate.tax) },
    { label: 'Replacement cost', value: money(estimate.total), strong: true },
    { label: 'Depreciation', value: money(estimate.depreciation) },
    { label: 'Actual cash value', value: money(estimate.actual_cash_value) },
    { label: 'Deductible', value: money(estimate.deductible) },
    { label: 'Net claim', value: money(estimate.net), strong: true },
]);

const decidedBy = computed(() =>
    estimate.decided_by === null ? '' : ` by ${estimate.decided_by}`,
);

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
} = useRecordActions('/estimates', 'estimate');

const moving = shallowRef<Move | null>(null);
const moveError = shallowRef<string | null>(null);
const decision = shallowRef<Decision | null>(null);
const asked = computed(() => DECISIONS[decision.value ?? 'approve']);
const busy = computed(() => moving.value !== null || writing.value || deletePending.value);

// A move takes its own button away: focus lands on the status card.
const status = useTemplateRef<HTMLElement>('status');
const focusStatus = (): void => status.value?.focus();
const focusAfterDecision = (): HTMLElement | null => (canDecide ? null : status.value);
const focusAfterDelete = (): HTMLElement | null => (canDelete ? null : status.value);

const move = (to: Move): void => {
    if (busy.value) {
        return;
    }

    moving.value = to;
    moveError.value = null;
    router.post(
        estimateUrl(summary.value.uuid, `/${to}`),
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
    <Breadcrumb :trail="[{ label: 'Estimates', href: estimateUrl() }, { label: summary.number }]" />
    <PageHeader :title="title">
        <template #actions>
            <Button v-if="canUpdate" as-child>
                <Link :href="estimateUrl(summary.uuid, '/edit')">
                    <Pencil class="size-4" aria-hidden="true" />
                    Edit
                </Link>
            </Button>
            <Button v-if="canSend" variant="outline" :disabled="busy" @click="move('send')">
                <Send class="size-4" aria-hidden="true" />
                {{ moving === 'send' ? 'Sending…' : 'Mark as sent' }}
            </Button>
            <template v-if="canDecide">
                <Button :disabled="busy" @click="ask('approve')">
                    <Check class="size-4" aria-hidden="true" />
                    Approve
                </Button>
                <Button variant="outline" :disabled="busy" @click="ask('reject')">
                    <X class="size-4" aria-hidden="true" />
                    Reject
                </Button>
            </template>
            <Button v-if="canReopen" variant="outline" :disabled="busy" @click="move('reopen')">
                <Undo2 class="size-4" aria-hidden="true" />
                {{ moving === 'reopen' ? 'Reopening…' : 'Reopen as draft' }}
            </Button>
            <Button v-if="canSupplement" as-child variant="outline">
                <Link :href="estimateUrl(undefined, `/create?parent=${summary.uuid}`)">
                    <FilePlus2 class="size-4" aria-hidden="true" />
                    Add supplement
                </Link>
            </Button>
            <!-- A file, not a page: a plain anchor, so Inertia does not visit it. -->
            <Button v-if="summary.deleted_at === null" as-child variant="outline">
                <a :href="estimateUrl(summary.uuid, '/pdf')" download>
                    <Download class="size-4" aria-hidden="true" />
                    Download PDF
                </a>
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

        <section
            ref="status"
            tabindex="-1"
            aria-label="Estimate details"
            class="focus-visible:outline-aq-focus rounded-xl transition-shadow duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
        >
            <Card>
                <CardHeader>
                    <CardTitle class="flex flex-wrap items-center gap-2">
                        {{ typeLabel(summary.type)
                        }}{{ summary.parent_uuid === null ? '' : ' supplement' }}
                        <EstimateStatusTag :status="summary.status" />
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
                        <DetailItem label="Customer" :value="summary.claimant" />
                        <DetailItem label="Property" :value="summary.property_address" />
                        <DetailItem
                            label="Created"
                            :value="`${formatDateTime(summary.created_at) || '—'} by ${summary.created_by}`"
                        />
                        <DetailItem
                            v-if="estimate.sent_at !== null"
                            label="Sent"
                            :value="formatDateTime(estimate.sent_at)"
                        />
                        <DetailItem
                            v-if="estimate.decided_at !== null"
                            label="Decided"
                            :value="`${formatDateTime(estimate.decided_at)}${decidedBy}`"
                        />
                        <DetailItem v-if="summary.parent_uuid !== null" label="Supplements">
                            <Link :href="estimateUrl(summary.parent_uuid)" :class="LINK">
                                Original estimate
                            </Link>
                        </DetailItem>
                    </dl>
                </CardContent>
            </Card>
        </section>

        <Card>
            <CardHeader>
                <CardTitle>Lines</CardTitle>
            </CardHeader>
            <CardContent class="flex flex-col gap-5">
                <p v-if="estimate.items.length === 0" :class="['text-sm', MUTED]">No lines yet.</p>
                <!-- A wide table scrolls; a keyboard has to reach the scroller. -->
                <section
                    v-else
                    tabindex="0"
                    aria-label="Estimate lines"
                    class="focus-visible:outline-aq-focus overflow-x-auto rounded-sm transition-shadow duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                >
                    <table class="w-full min-w-xl text-sm tabular-nums">
                        <thead>
                            <tr :class="['text-xs', MUTED]">
                                <th scope="col" class="py-2 text-left font-semibold">Item</th>
                                <th scope="col" class="px-3 py-2 text-right font-semibold">
                                    Quantity
                                </th>
                                <th scope="col" class="px-3 py-2 text-right font-semibold">
                                    Unit price
                                </th>
                                <th scope="col" class="px-3 py-2 text-right font-semibold">
                                    Depreciation
                                </th>
                                <th scope="col" class="py-2 text-right font-semibold">Amount</th>
                            </tr>
                        </thead>
                        <tbody v-for="group in sections" :key="group.items[0]?.uuid">
                            <tr v-if="group.name !== null">
                                <th
                                    scope="rowgroup"
                                    colspan="5"
                                    class="border-aq-content-line border-t pt-3 pb-1 text-left text-base font-bold"
                                >
                                    {{ group.name }}
                                </th>
                            </tr>
                            <tr
                                v-for="item in group.items"
                                :key="item.uuid"
                                class="border-aq-content-line border-t align-top"
                            >
                                <th scope="row" class="py-2 text-left font-medium">
                                    {{ item.name }}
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
                                <td class="px-3 py-2 text-right whitespace-nowrap">
                                    {{ item.quantity }} {{ item.unit }}
                                </td>
                                <td class="px-3 py-2 text-right">{{ money(item.unit_price) }}</td>
                                <td class="px-3 py-2 text-right">{{ money(item.depreciation) }}</td>
                                <td class="py-2 text-right font-semibold">
                                    {{ money(item.amount) }}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </section>

                <TotalsSummary :rows="totalRows" />

                <div v-if="estimate.notes !== null">
                    <h3 :class="['text-xs font-medium', MUTED]">Note to the customer</h3>
                    <p class="mt-1 text-sm wrap-anywhere whitespace-pre-line">
                        {{ estimate.notes }}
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
        <p :class="['text-sm', MUTED]">{{ summary.number }} · {{ money(estimate.total) }}</p>
    </CrudDialog>

    <CrudDialog
        :open="pendingDelete !== null"
        title="Delete estimate?"
        description="The estimate is soft-deleted and can be restored later."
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
