<script setup lang="ts">
/** The customer list. The URL owns search, filters, sort and page; the server applies them. */
import { computed, defineAsyncComponent } from 'vue';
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
import { useStableRowActions } from '@/lib/row-actions';
import { tableDefaultsFrom, tableErrorFrom, type TableFilters } from '@/lib/table';
import { useRecordActions } from '@/lib/record-actions';
import { VIEWER_TIME_ZONE, withViewerZone } from '@/Modules/Customers/viewerZone';

/* Only a list with phones downloads libphonenumber. */
const PhoneText = defineAsyncComponent(() => import('@/Modules/Catalogs/components/PhoneText.vue'));

defineOptions({ layout: AppLayout, inheritAttrs: false });

type Customer = Modules.Customers.Data.CustomerData;

const {
    customers,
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
    customers: Modules.Customers.Data.CustomerCollectionData;
    filters: Modules.Customers.Data.CustomerFilterData;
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

const columns: SimpleColumn<Customer>[] = [
    /* By last name, the server's default order, so the header shows it. */
    {
        accessorKey: 'first_name',
        sortKey: 'last_name',
        header: 'Name',
        hidable: false,
        className: 'min-w-44',
    },
    { accessorKey: 'email', header: 'Contact', className: `max-w-64 ${MUTED}` },
    {
        accessorKey: 'properties_count',
        header: 'Properties',
        sortable: false,
        align: 'right',
        hideBelow: 'md',
        className: `tabular-nums ${MUTED}`,
    },
    {
        accessorKey: 'created_at',
        header: 'Created',
        align: 'right',
        hideBelow: 'lg',
        className: `whitespace-nowrap tabular-nums ${MUTED}`,
    },
];

const filterDefs: CrudFilterDef[] = [
    {
        key: 'created',
        label: 'Created',
        type: 'date-range',
        fromKey: 'created_from',
        toKey: 'created_to',
        presets: true,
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
} = useCrudTable({ endpoint: '/customers', defaults: tableDefaultsFrom(filters) });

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
} = useRecordActions('/customers', 'customer');

const subtitle = computed(() => {
    const matches = customers.total === 1 ? 'customer matches' : 'customers match';
    const scope = filters.trashed
        ? 'Showing deleted records only.'
        : 'Deleted records are excluded.';

    return `${customers.total} ${matches} the current view. ${scope}`;
});

const filterError = computed(
    () =>
        ['created_from', 'created_to', 'trashed'].map((key) => errors?.[key]).find(Boolean) ?? null,
);

const actionsFor = (row: Customer): DataTableRowAction[] => {
    const live = row.deleted_at === null;
    const base = `/customers/${row.uuid}`;

    return [
        ...(canView ? [{ label: 'View', icon: Eye, href: base }] : []),
        ...(canUpdate && live ? [{ label: 'Edit', icon: Pencil, href: `${base}/edit` }] : []),
        ...(canRestore && !live
            ? [{ label: 'Restore', icon: RotateCcw, onSelect: () => restore(row.uuid) }]
            : []),
        ...(canDelete && live
            ? [
                  {
                      label: 'Delete',
                      icon: Trash2,
                      destructive: true,
                      onSelect: () => askDelete({ uuid: row.uuid, name: row.full_name }),
                  },
              ]
            : []),
    ];
};
const actionsOf = useStableRowActions(() => customers.data, actionsFor);

const rowState = (row: Customer): 'default' | 'deleted' =>
    row.deleted_at === null ? 'default' : 'deleted';
const selectionLabel = (row: Customer): string => row.full_name;
</script>

<template>
    <Head title="Customers" />
    <PageHeader title="Customers" :subtitle="subtitle" />

    <DataTableKit
        class="mt-4"
        v-bind="kitProps"
        :columns="columns"
        :data="customers.data"
        :total="customers.total"
        :page="customers.current_page"
        :per-page="customers.per_page"
        :loading="pending"
        :busy="writing || deletePending"
        :error="error"
        :retryable="error !== null"
        :action-error="writeError ?? tableErrorFrom(errors) ?? filterError"
        @retry="retry"
        title="All customers"
        description="People a claim is filed for."
        search-placeholder="Search name, email or phone…"
        :filter-count="activeFilterCount"
        :has-active-filters="hasActiveFilters"
        :export-formats="canExport ? ['csv', 'xlsx', 'pdf'] : []"
        :export-href="canExport ? exportUrl : undefined"
        :row-state="rowState"
        :selection-label="selectionLabel"
        keep-selection-for-same-rows
        :can-bulk-delete="canBulkDelete"
        :can-bulk-restore="canBulkRestore"
        :empty-title="hasActiveFilters ? 'No customers match your filters' : 'No customers yet'"
        :empty-description="
            hasActiveFilters ? 'Try another search or remove a filter.' : 'Add the first customer.'
        "
        @bulk-delete="bulk('bulk-delete', $event)"
        @bulk-restore="bulk('bulk-restore', $event)"
    >
        <template v-if="canCreate" #actions>
            <Button as-child class="h-9">
                <Link href="/customers/create">
                    <Plus class="size-4" aria-hidden="true" />
                    Add customer
                </Link>
            </Button>
        </template>
        <template #filters>
            <CrudFilters
                :defs="filterDefs"
                :state="state"
                :disabled="pending"
                @change="applyFilters"
            />
        </template>
        <template #cell-first_name="{ row }">
            <span class="flex min-w-0 flex-col items-start gap-0.5">
                <Link
                    v-if="canView"
                    :href="`/customers/${row.uuid}`"
                    class="text-surface-900 dark:text-surface-0 hover:text-aq-accent-text focus-visible:outline-aq-focus font-medium wrap-break-word transition-colors duration-150 focus-visible:outline-2 motion-reduce:transition-none"
                >
                    {{ row.full_name }}
                </Link>
                <span v-else class="text-surface-900 dark:text-surface-0 font-medium">
                    {{ row.full_name }}
                </span>
                <span v-if="row.occupation" :class="['text-xs', MUTED]">{{ row.occupation }}</span>
                <Tag v-if="row.deleted_at !== null" variant="destructive">Deleted</Tag>
            </span>
        </template>
        <template #cell-email="{ row }">
            <span v-if="row.email" class="block truncate" :title="row.email">{{ row.email }}</span>
            <span
                v-if="row.cell_phone ?? row.home_phone"
                class="block whitespace-nowrap tabular-nums"
            >
                <PhoneText :value="row.cell_phone ?? row.home_phone ?? ''" />
            </span>
        </template>
        <template #cell-properties_count="{ row }">
            {{ row.properties_count ?? 0 }}
        </template>
        <template #cell-created_at="{ row }">
            <template v-if="formatDateTime(row.created_at)">
                {{ formatDateTime(row.created_at) }}
            </template>
            <NotSet v-else />
        </template>
        <template #rowActions="{ row }">
            <DataTableRowActions
                :label="`Actions for ${row.full_name}`"
                :actions="actionsOf(row)"
            />
        </template>
        <template v-if="hasActiveFilters" #emptyAction>
            <Button variant="outline" size="lg" @click="reset">Clear all filters</Button>
        </template>
    </DataTableKit>

    <CrudDialog
        :open="pendingDelete !== null"
        title="Delete customer?"
        description="The record is soft-deleted and can be restored later. Its properties stay on file."
        confirm-label="Delete"
        confirm-variant="destructive"
        :loading="deletePending"
        :confirm-disabled="writing"
        :error="deleteError"
        @update:open="(open) => !open && cancelDelete()"
        @confirm="confirmDelete"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">{{ pendingDelete?.name }}</p>
    </CrudDialog>
</template>
