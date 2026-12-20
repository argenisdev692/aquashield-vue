<script setup lang="ts">
/** The claim list: server-side table with filters, export and row actions. */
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
import StatusBadge from '@/Modules/Claims/components/StatusBadge.vue';
import {
    CLAIMS,
    claimUrl,
    day,
    EXPORT_FORMATS,
    isDeleted,
    type Claim,
    type Option,
} from '@/Modules/Claims/definitions';
import { VIEWER_TIME_ZONE, withViewerZone } from '@/Modules/Customers/viewerZone';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const {
    claims,
    filters,
    statusOptions,
    damageTypeOptions,
    insuranceCompanyOptions,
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
    claims: Modules.Claims.Data.ClaimCollectionData;
    filters: Modules.Claims.Data.ClaimFilterData;
    statusOptions: Option[];
    damageTypeOptions: Option[];
    insuranceCompanyOptions: Option[];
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

const FILTER_KEYS = [
    'claim_status',
    'type_damage',
    'insurance_company',
    'date_of_loss_from',
    'date_of_loss_to',
    'created_from',
    'created_to',
    'trashed',
    'uuids',
];

const filterDefs = computed<CrudFilterDef[]>(() => [
    {
        key: 'claim_status',
        label: 'Status',
        type: 'select',
        placeholder: 'Any status',
        options: statusOptions,
    },
    {
        key: 'type_damage',
        label: 'Damage type',
        type: 'select',
        placeholder: 'Any damage',
        options: damageTypeOptions,
    },
    {
        key: 'insurance_company',
        label: 'Insurance company',
        type: 'select',
        placeholder: 'Any insurer',
        options: insuranceCompanyOptions,
    },
    {
        key: 'date_of_loss',
        label: 'Date of loss',
        type: 'date-range',
        fromKey: 'date_of_loss_from',
        toKey: 'date_of_loss_to',
    },
    {
        key: 'created',
        label: 'Filed',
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
]);

const columns: SimpleColumn<Claim>[] = [
    { accessorKey: 'claim_internal_id', header: 'Claim', hidable: false, className: 'min-w-40' },
    {
        accessorKey: 'customer',
        header: 'Customer',
        sortable: false,
        className: 'max-w-64 truncate',
    },
    {
        accessorKey: 'property',
        header: 'Property',
        sortable: false,
        hideBelow: 'lg',
        className: 'max-w-64 truncate',
    },
    { accessorKey: 'claim_status', header: 'Status', sortable: false, hideBelow: 'sm' },
    {
        accessorKey: 'type_damage',
        header: 'Damage',
        sortable: false,
        hideBelow: 'xl',
        className: MUTED,
    },
    {
        accessorKey: 'date_of_loss',
        header: 'Date of loss',
        hideBelow: 'md',
        className: `whitespace-nowrap tabular-nums ${MUTED}`,
    },
    {
        accessorKey: 'created_at',
        header: 'Filed',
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
} = useCrudTable({ endpoint: '/claims', defaults: tableDefaultsFrom(filters) });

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
} = useRecordActions('/claims', CLAIMS.singular);

const subtitle = computed(() => {
    const matches = claims.total === 1 ? 'claim matches' : 'claims match';
    const scope = filters.trashed ? 'Showing deleted claims only.' : 'Deleted claims are excluded.';

    return `${claims.total} ${matches} the current view. ${scope}`;
});

const filterError = computed(() => FILTER_KEYS.map((key) => errors?.[key]).find(Boolean) ?? null);

const actionsFor = (row: Claim): DataTableRowAction[] => {
    const live = !isDeleted(row);

    return [
        ...(canView ? [{ label: 'View', icon: Eye, href: claimUrl(row.uuid) }] : []),
        ...(canUpdate && live
            ? [{ label: 'Edit', icon: Pencil, href: claimUrl(row.uuid, '/edit') }]
            : []),
        ...(canRestore && !live
            ? [{ label: 'Restore', icon: RotateCcw, onSelect: () => restore(row.uuid) }]
            : []),
        ...(canDelete && live
            ? [
                  {
                      label: 'Delete',
                      icon: Trash2,
                      destructive: true,
                      onSelect: () => askDelete({ uuid: row.uuid, name: row.claim_internal_id }),
                  },
              ]
            : []),
    ];
};
const actionsOf = useStableRowActions(() => claims.data, actionsFor);

const rowState = (row: Claim): 'default' | 'deleted' => (isDeleted(row) ? 'deleted' : 'default');
const selectionLabel = (row: Claim): string => row.claim_internal_id;
</script>

<template>
    <Head title="Claims" />
    <PageHeader title="Claims" :subtitle="subtitle" />

    <DataTableKit
        class="mt-4"
        v-bind="kitProps"
        :columns="columns"
        :data="claims.data"
        :total="claims.total"
        :page="claims.current_page"
        :per-page="claims.per_page"
        :loading="pending"
        :busy="writing || deletePending"
        :error="error"
        :retryable="error !== null"
        :action-error="writeError ?? tableErrorFrom(errors) ?? filterError"
        @retry="retry"
        :title="CLAIMS.title"
        :description="CLAIMS.description"
        search-placeholder="Search by number, customer or address…"
        :filter-count="activeFilterCount"
        :has-active-filters="hasActiveFilters"
        :export-formats="canExport ? [...EXPORT_FORMATS] : []"
        :export-href="canExport ? exportUrl : undefined"
        :row-state="rowState"
        :selection-label="selectionLabel"
        keep-selection-for-same-rows
        :can-bulk-delete="canBulkDelete"
        :can-bulk-restore="canBulkRestore"
        :empty-title="hasActiveFilters ? 'No claims match your filters' : 'No claims yet'"
        :empty-description="
            hasActiveFilters
                ? 'Try another search or remove a filter.'
                : 'Filed claims appear here.'
        "
        @bulk-delete="bulk('bulk-delete', $event)"
        @bulk-restore="bulk('bulk-restore', $event)"
    >
        <template v-if="canCreate" #actions>
            <Button as-child class="h-9">
                <Link :href="claimUrl(undefined, '/create')">
                    <Plus class="size-4" aria-hidden="true" />
                    New claim
                </Link>
            </Button>
        </template>
        <template #filters>
            <CrudFilters
                :defs="filterDefs"
                :state="state"
                :disabled="pending || writing"
                @change="applyFilters"
            />
        </template>
        <template #cell-claim_internal_id="{ row }">
            <span class="flex min-w-0 flex-col">
                <span class="flex flex-wrap items-center gap-2">
                    <Link v-if="canView" :href="claimUrl(row.uuid)" :class="LINK">
                        {{ row.claim_internal_id }}
                    </Link>
                    <span v-else class="text-surface-900 dark:text-surface-0 font-semibold">
                        {{ row.claim_internal_id }}
                    </span>
                    <Tag
                        v-if="isDeleted(row)"
                        variant="destructive"
                        class="tracking-normal normal-case"
                    >
                        Deleted
                    </Tag>
                </span>
                <span :class="['truncate text-xs', MUTED]">Policy {{ row.policy_number }}</span>
            </span>
        </template>
        <template #cell-customer="{ row }">
            <template v-if="row.customer">{{ row.customer.label }}</template>
            <NotSet v-else />
        </template>
        <template #cell-property="{ row }">{{ row.property.label }}</template>
        <template #cell-claim_status="{ row }">
            <StatusBadge :label="row.claim_status.label" :color="row.claim_status_color" />
        </template>
        <template #cell-type_damage="{ row }">{{ row.type_damage.label }}</template>
        <template #cell-date_of_loss="{ row }">
            <template v-if="day(row.date_of_loss)">{{ day(row.date_of_loss) }}</template>
            <NotSet v-else />
        </template>
        <template #cell-created_at="{ row }">
            <template v-if="formatDateTime(row.created_at)">
                {{ formatDateTime(row.created_at) }}
            </template>
            <NotSet v-else />
        </template>
        <template #rowActions="{ row }">
            <DataTableRowActions
                :label="`Actions for claim ${row.claim_internal_id}`"
                :actions="actionsOf(row)"
            />
        </template>
        <template v-if="hasActiveFilters" #emptyAction>
            <Button variant="outline" size="lg" @click="reset">Clear all filters</Button>
        </template>
    </DataTableKit>

    <CrudDialog
        :open="pendingDelete !== null"
        title="Delete claim?"
        description="The claim is soft-deleted and can be restored later."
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
