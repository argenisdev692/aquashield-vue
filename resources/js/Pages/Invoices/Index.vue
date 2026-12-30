<script setup lang="ts">
/** The invoice list: server-side table with filters, export and row actions. */
import { computed } from 'vue';
import { Head, Link } from '@inertiajs/vue3';
import { Eye, Pencil, Plus, RotateCcw, Trash2 } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import CrudFilters from '@/Components/DataTable/CrudFilters.vue';
import DataTableKit from '@/Components/DataTable/DataTableKit.vue';
import DataTableRowActions, {
    type DataTableRowAction,
} from '@/Components/DataTable/DataTableRowActions.vue';
import NotSet from '@/Components/NotSet.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Tag } from '@/Components/ui/tag';
import type { CrudFilterDef } from '@/lib/crud-filters';
import { useCrudTable } from '@/lib/crud-table';
import type { SimpleColumn } from '@/lib/data-table';
import { useRecordActions } from '@/lib/record-actions';
import { useStableRowActions } from '@/lib/row-actions';
import { tableDefaultsFrom, tableErrorFrom } from '@/lib/table';
import { money } from '@/Modules/Estimates/definitions';
import InvoiceStatusTag from '@/Modules/Invoices/components/InvoiceStatusTag.vue';
import {
    day,
    invoiceUrl,
    isDeletable,
    isDraft,
    STATUS_OPTIONS,
    type Invoice,
} from '@/Modules/Invoices/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const {
    invoices,
    filters,
    canCreate,
    canView,
    canUpdate,
    canDelete,
    canRestore,
    canBulkDelete,
    canBulkRestore,
    canExport,
    errors = undefined,
} = defineProps<{
    invoices: Modules.Invoices.Data.InvoiceCollectionData;
    filters: Modules.Invoices.Data.InvoiceFilterData;
    canCreate: boolean;
    canView: boolean;
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
    canBulkDelete: boolean;
    canBulkRestore: boolean;
    canExport: boolean;
    /** Inertia's shared validation bag for a malformed table URL. */
    errors?: Record<string, string>;
}>();

const MUTED = 'text-surface-600 dark:text-surface-300';
const LINK =
    'rounded-sm font-semibold text-aq-accent-text underline-offset-4 transition-colors duration-150 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aq-focus motion-reduce:transition-none';

const FILTER_KEYS = ['status', 'claim', 'date_from', 'date_to', 'trashed', 'uuids'];

/* The invoice date is a calendar day, so the range needs no viewer time zone. */
const FILTERS: CrudFilterDef[] = [
    {
        key: 'status',
        label: 'Status',
        type: 'select',
        placeholder: 'Any status',
        options: STATUS_OPTIONS,
    },
    {
        key: 'date',
        label: 'Invoice date',
        type: 'date-range',
        fromKey: 'date_from',
        toKey: 'date_to',
    },
    {
        key: 'trashed',
        label: 'Records',
        type: 'select',
        placeholder: 'Active only',
        options: [{ value: '1', label: 'Deleted only' }],
    },
];

const columns: SimpleColumn<Invoice>[] = [
    {
        accessorKey: 'number',
        header: 'Invoice',
        sortable: false,
        hidable: false,
        className: 'min-w-36',
    },
    {
        accessorKey: 'bill_to_name',
        header: 'Bill to',
        sortable: false,
        hideBelow: 'md',
        className: 'max-w-64 truncate',
    },
    {
        accessorKey: 'property_address',
        header: 'Property',
        sortable: false,
        hideBelow: 'xl',
        className: `max-w-64 truncate ${MUTED}`,
    },
    { accessorKey: 'status', header: 'Status', sortable: false },
    {
        accessorKey: 'invoice_date',
        header: 'Date',
        hideBelow: 'lg',
        className: 'whitespace-nowrap tabular-nums',
    },
    {
        accessorKey: 'total',
        header: 'Total',
        align: 'right',
        hideBelow: 'sm',
        className: 'whitespace-nowrap tabular-nums',
    },
    {
        accessorKey: 'balance_due',
        header: 'Balance due',
        align: 'right',
        className: 'whitespace-nowrap tabular-nums',
    },
];

const {
    state,
    pending,
    error,
    retry,
    activeFilterCount,
    hasActiveFilters,
    setFilters,
    reset,
    exportUrl,
    kitProps,
} = useCrudTable({ endpoint: invoiceUrl(), defaults: tableDefaultsFrom(filters) });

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
    bulk,
} = useRecordActions('/invoices', 'invoice');

const subtitle = computed(() => {
    const matches = invoices.total === 1 ? 'invoice matches' : 'invoices match';
    const scope = filters.trashed
        ? 'Showing deleted invoices only.'
        : 'Deleted invoices are excluded.';

    return `${invoices.total} ${matches} the current view. ${scope}`;
});

const filterError = computed(() => FILTER_KEYS.map((key) => errors?.[key]).find(Boolean) ?? null);

const actionsFor = (row: Invoice): DataTableRowAction[] => [
    ...(canView ? [{ label: 'View', icon: Eye, href: invoiceUrl(row.uuid) }] : []),
    ...(canUpdate && isDraft(row)
        ? [{ label: 'Edit', icon: Pencil, href: invoiceUrl(row.uuid, '/edit') }]
        : []),
    ...(canRestore && row.deleted_at !== null
        ? [{ label: 'Restore', icon: RotateCcw, onSelect: () => restore(row.uuid) }]
        : []),
    ...(canDelete && isDeletable(row)
        ? [
              {
                  label: 'Delete',
                  icon: Trash2,
                  destructive: true,
                  onSelect: () => askDelete({ uuid: row.uuid, name: row.number }),
              },
          ]
        : []),
];
const actionsOf = useStableRowActions(() => invoices.data, actionsFor);

const rowState = (row: Invoice): 'default' | 'deleted' =>
    row.deleted_at === null ? 'default' : 'deleted';
const selectionLabel = (row: Invoice): string => row.number;
</script>

<template>
    <Head title="Invoices" />
    <PageHeader title="Invoices" :subtitle="subtitle" />

    <p v-if="filters.claim !== null" class="mt-4 text-sm">
        Showing the invoices of one claim.
        <Link :href="invoiceUrl()" :class="LINK">Show all invoices</Link>
    </p>

    <DataTableKit
        class="mt-4"
        v-bind="kitProps"
        :columns="columns"
        :data="invoices.data"
        :total="invoices.total"
        :page="invoices.current_page"
        :per-page="invoices.per_page"
        :loading="pending"
        :busy="writing || deletePending"
        :error="error"
        :retryable="error !== null"
        :action-error="writeError ?? tableErrorFrom(errors) ?? filterError"
        @retry="retry"
        title="All invoices"
        description="Bills for the approved estimates of your claims."
        search-placeholder="Search by number, claim or customer…"
        :filter-count="activeFilterCount"
        :has-active-filters="hasActiveFilters"
        :export-formats="canExport ? ['csv', 'xlsx', 'pdf'] : []"
        :export-href="canExport ? exportUrl : undefined"
        :row-state="rowState"
        :selection-label="selectionLabel"
        keep-selection-for-same-rows
        :can-bulk-delete="canBulkDelete"
        :can-bulk-restore="canBulkRestore"
        delete-description="Only draft and cancelled invoices are deleted; sent and paid ones are skipped. They can be restored later."
        :empty-title="hasActiveFilters ? 'No invoices match your filters' : 'No invoices yet'"
        :empty-description="
            hasActiveFilters
                ? 'Try another search or remove a filter.'
                : 'Approve a claim’s estimate, then create its invoice.'
        "
        @bulk-delete="bulk('bulk-delete', $event)"
        @bulk-restore="bulk('bulk-restore', $event)"
    >
        <template v-if="canCreate" #actions>
            <Button as-child class="h-9">
                <Link :href="invoiceUrl(undefined, '/create')">
                    <Plus class="size-4" aria-hidden="true" />
                    New invoice
                </Link>
            </Button>
        </template>
        <template #filters>
            <CrudFilters
                :defs="FILTERS"
                :state="state"
                :disabled="pending || writing"
                @change="setFilters"
            />
        </template>
        <template #cell-number="{ row }">
            <span class="flex min-w-0 flex-col items-start gap-0.5">
                <Link v-if="canView" :href="invoiceUrl(row.uuid)" :class="LINK">
                    {{ row.number }}
                </Link>
                <span v-else class="font-semibold">{{ row.number }}</span>
                <span :class="['text-xs', MUTED]">{{ row.claim_reference }}</span>
                <Tag
                    v-if="row.deleted_at !== null"
                    variant="destructive"
                    class="tracking-normal normal-case"
                >
                    Deleted
                </Tag>
            </span>
        </template>
        <template #cell-status="{ row }"><InvoiceStatusTag :status="row.status" /></template>
        <template #cell-invoice_date="{ row }">
            <template v-if="day(row.invoice_date)">{{ day(row.invoice_date) }}</template>
            <NotSet v-else />
        </template>
        <template #cell-total="{ row }">{{ money(row.total) }}</template>
        <template #cell-balance_due="{ row }">{{ money(row.balance_due) }}</template>
        <template #rowActions="{ row }">
            <DataTableRowActions :label="`Actions for ${row.number}`" :actions="actionsOf(row)" />
        </template>
        <template v-if="hasActiveFilters" #emptyAction>
            <Button variant="outline" size="lg" @click="reset">Clear all filters</Button>
        </template>
    </DataTableKit>

    <CrudDialog
        :open="pendingDelete !== null"
        title="Delete invoice?"
        description="The invoice is soft-deleted and can be restored later."
        confirm-label="Delete"
        confirm-variant="destructive"
        :loading="deletePending"
        :confirm-disabled="writing"
        :error="deleteError"
        @update:open="(open) => !open && cancelDelete()"
        @confirm="confirmDelete"
    >
        <p :class="['text-sm', MUTED]">{{ pendingDelete?.name }}</p>
    </CrudDialog>
</template>
