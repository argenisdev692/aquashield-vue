<script setup lang="ts">
/** The estimate list: server-side table with filters, export and row actions. */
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
import { formatDateTime } from '@/lib/date';
import { useRecordActions } from '@/lib/record-actions';
import { useStableRowActions } from '@/lib/row-actions';
import { tableDefaultsFrom, tableErrorFrom, type TableFilters } from '@/lib/table';
import { VIEWER_TIME_ZONE, withViewerZone } from '@/Modules/Customers/viewerZone';
import EstimateStatusTag from '@/Modules/Estimates/components/EstimateStatusTag.vue';
import {
    estimateUrl,
    isDeletable,
    isDraft,
    money,
    STATUS_OPTIONS,
    TYPE_OPTIONS,
    typeLabel,
    type Estimate,
} from '@/Modules/Estimates/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const {
    estimates,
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
    estimates: Modules.Estimates.Data.EstimateCollectionData;
    filters: Modules.Estimates.Data.EstimateFilterData;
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

const FILTER_KEYS = ['status', 'type', 'claim', 'created_from', 'created_to', 'trashed', 'uuids'];

const FILTERS: CrudFilterDef[] = [
    {
        key: 'status',
        label: 'Status',
        type: 'select',
        placeholder: 'Any status',
        options: STATUS_OPTIONS,
    },
    { key: 'type', label: 'Type', type: 'select', placeholder: 'Any type', options: TYPE_OPTIONS },
    {
        key: 'created',
        label: 'Created',
        type: 'date-range',
        fromKey: 'created_from',
        toKey: 'created_to',
        timeZone: VIEWER_TIME_ZONE,
    },
    {
        key: 'trashed',
        label: 'Records',
        type: 'select',
        placeholder: 'Active only',
        options: [{ value: '1', label: 'Deleted only' }],
    },
];

const columns: SimpleColumn<Estimate>[] = [
    {
        accessorKey: 'number',
        header: 'Estimate',
        sortable: false,
        hidable: false,
        className: 'min-w-40',
    },
    {
        accessorKey: 'claimant',
        header: 'Customer',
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
        accessorKey: 'total',
        header: 'Total',
        align: 'right',
        className: 'whitespace-nowrap tabular-nums',
    },
    {
        accessorKey: 'net',
        header: 'Net claim',
        sortable: false,
        align: 'right',
        hideBelow: 'lg',
        className: 'whitespace-nowrap tabular-nums',
    },
    {
        accessorKey: 'created_at',
        header: 'Created',
        align: 'right',
        hideBelow: 'xl',
        className: `whitespace-nowrap tabular-nums ${MUTED}`,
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
} = useCrudTable({ endpoint: estimateUrl(), defaults: tableDefaultsFrom(filters) });

const applyFilters = (patch: TableFilters): void => setFilters(withViewerZone(patch));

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
} = useRecordActions('/estimates', 'estimate');

const subtitle = computed(() => {
    const matches = estimates.total === 1 ? 'estimate matches' : 'estimates match';
    const scope = filters.trashed
        ? 'Showing deleted estimates only.'
        : 'Deleted estimates are excluded.';

    return `${estimates.total} ${matches} the current view. ${scope}`;
});

const filterError = computed(() => FILTER_KEYS.map((key) => errors?.[key]).find(Boolean) ?? null);

const actionsFor = (row: Estimate): DataTableRowAction[] => [
    ...(canView ? [{ label: 'View', icon: Eye, href: estimateUrl(row.uuid) }] : []),
    ...(canUpdate && isDraft(row)
        ? [{ label: 'Edit', icon: Pencil, href: estimateUrl(row.uuid, '/edit') }]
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
const actionsOf = useStableRowActions(() => estimates.data, actionsFor);

const rowState = (row: Estimate): 'default' | 'deleted' =>
    row.deleted_at === null ? 'default' : 'deleted';
const selectionLabel = (row: Estimate): string => row.number;
</script>

<template>
    <Head title="Estimates" />
    <PageHeader title="Estimates" :subtitle="subtitle" />

    <p v-if="filters.claim !== null" class="mt-4 text-sm">
        Showing the estimates of one claim.
        <Link :href="estimateUrl()" :class="LINK">Show all estimates</Link>
    </p>

    <DataTableKit
        class="mt-4"
        v-bind="kitProps"
        :columns="columns"
        :data="estimates.data"
        :total="estimates.total"
        :page="estimates.current_page"
        :per-page="estimates.per_page"
        :loading="pending"
        :busy="writing || deletePending"
        :error="error"
        :retryable="error !== null"
        :action-error="writeError ?? tableErrorFrom(errors) ?? filterError"
        @retry="retry"
        title="All estimates"
        description="Priced estimates of your claims."
        search-placeholder="Search by claim, customer or address…"
        :filter-count="activeFilterCount"
        :has-active-filters="hasActiveFilters"
        :export-formats="canExport ? ['csv', 'xlsx', 'pdf'] : []"
        :export-href="canExport ? exportUrl : undefined"
        :row-state="rowState"
        :selection-label="selectionLabel"
        keep-selection-for-same-rows
        :can-bulk-delete="canBulkDelete"
        :can-bulk-restore="canBulkRestore"
        delete-description="Only draft and rejected estimates are deleted; sent and approved ones are skipped. They can be restored later."
        :empty-title="hasActiveFilters ? 'No estimates match your filters' : 'No estimates yet'"
        :empty-description="
            hasActiveFilters
                ? 'Try another search or remove a filter.'
                : 'Register a claim’s scope sheet, then create its estimate.'
        "
        @bulk-delete="bulk('bulk-delete', $event)"
        @bulk-restore="bulk('bulk-restore', $event)"
    >
        <template v-if="canCreate" #actions>
            <Button as-child class="h-9">
                <Link :href="estimateUrl(undefined, '/create')">
                    <Plus class="size-4" aria-hidden="true" />
                    New estimate
                </Link>
            </Button>
        </template>
        <template #filters>
            <CrudFilters
                :defs="FILTERS"
                :state="state"
                :disabled="pending || writing"
                @change="applyFilters"
            />
        </template>
        <template #cell-number="{ row }">
            <span class="flex min-w-0 flex-col items-start gap-0.5">
                <Link v-if="canView" :href="estimateUrl(row.uuid)" :class="LINK">
                    {{ row.number }}
                </Link>
                <span v-else class="font-semibold">{{ row.number }}</span>
                <span :class="['text-xs', MUTED]">
                    {{ typeLabel(row.type) }}{{ row.parent_uuid === null ? '' : ' supplement' }}
                </span>
                <Tag
                    v-if="row.deleted_at !== null"
                    variant="destructive"
                    class="tracking-normal normal-case"
                >
                    Deleted
                </Tag>
            </span>
        </template>
        <template #cell-claimant="{ row }">
            <template v-if="row.claimant">{{ row.claimant }}</template>
            <NotSet v-else />
        </template>
        <template #cell-status="{ row }"><EstimateStatusTag :status="row.status" /></template>
        <template #cell-total="{ row }">{{ money(row.total) }}</template>
        <template #cell-net="{ row }">{{ money(row.net) }}</template>
        <template #cell-created_at="{ row }">
            <template v-if="formatDateTime(row.created_at)">
                {{ formatDateTime(row.created_at) }}
            </template>
            <NotSet v-else />
        </template>
        <template #rowActions="{ row }">
            <DataTableRowActions :label="`Actions for ${row.number}`" :actions="actionsOf(row)" />
        </template>
        <template v-if="hasActiveFilters" #emptyAction>
            <Button variant="outline" size="lg" @click="reset">Clear all filters</Button>
        </template>
    </DataTableKit>

    <CrudDialog
        :open="pendingDelete !== null"
        title="Delete estimate?"
        description="The estimate is soft-deleted and can be restored later."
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
