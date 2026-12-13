<script setup lang="ts">
/** The property list. The URL owns search, filters, sort and page; the server applies them. */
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
import { useStableRowActions } from '@/lib/row-actions';
import { tableDefaultsFrom, tableErrorFrom } from '@/lib/table';
import { useRecordActions } from '@/Modules/Customers/composables/useRecordActions';
import { US_STATE_OPTIONS } from '@/Modules/Customers/states';

defineOptions({ layout: AppLayout, inheritAttrs: false });

type Property = Modules.Customers.Data.PropertyData;

const {
    properties,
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
    properties: Modules.Customers.Data.PropertyCollectionData;
    filters: Modules.Customers.Data.PropertyFilterData;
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

const columns: SimpleColumn<Property>[] = [
    { accessorKey: 'address', header: 'Address', hidable: false, className: 'min-w-48' },
    { accessorKey: 'city', header: 'City', className: MUTED },
    { accessorKey: 'state', header: 'State', hideBelow: 'sm', className: MUTED },
    { accessorKey: 'zip_code', header: 'ZIP', hideBelow: 'md', className: `tabular-nums ${MUTED}` },
    {
        accessorKey: 'customers',
        header: 'Customers',
        sortable: false,
        hideBelow: 'md',
        className: `max-w-60 ${MUTED}`,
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
        key: 'state',
        label: 'State',
        type: 'select',
        placeholder: 'All states',
        options: US_STATE_OPTIONS,
    },
    { key: 'city', label: 'City', type: 'text', placeholder: 'City' },
    { key: 'zip_code', label: 'ZIP code', type: 'text', placeholder: 'ZIP' },
    { key: 'created', label: 'Created', type: 'date-range', presets: true, timeZone: 'UTC' },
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
    activeFilterCount,
    hasActiveFilters,
    setFilters,
    reset,
    exportUrl,
    kitProps,
} = useCrudTable({ endpoint: '/properties', defaults: tableDefaultsFrom(filters) });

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
} = useRecordActions('/properties', 'property');

const subtitle = computed(() => {
    const matches = properties.total === 1 ? 'property matches' : 'properties match';
    const scope = filters.trashed
        ? 'Showing deleted records only.'
        : 'Deleted records are excluded.';

    return `${properties.total} ${matches} the current view. ${scope}`;
});

const filterError = computed(
    () =>
        ['state', 'city', 'zip_code', 'date_from', 'date_to', 'trashed']
            .map((key) => errors?.[key])
            .find(Boolean) ?? null,
);

/* The owner stands for the property; without one, whoever comes first. */
const mainCustomer = (row: Property): Modules.Customers.Data.LinkedCustomerData | undefined =>
    row.customers.find((customer) => customer.role === 'owner') ?? row.customers[0];

const actionsFor = (row: Property): DataTableRowAction[] => {
    const live = row.deleted_at === null;
    const base = `/properties/${row.uuid}`;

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
                      onSelect: () => askDelete({ uuid: row.uuid, name: row.full_address }),
                  },
              ]
            : []),
    ];
};
const actionsOf = useStableRowActions(() => properties.data, actionsFor);

const rowState = (row: Property): 'default' | 'deleted' =>
    row.deleted_at === null ? 'default' : 'deleted';
const selectionLabel = (row: Property): string => row.full_address;
const street = (row: Property): string => [row.address, row.address2].filter(Boolean).join(', ');
</script>

<template>
    <Head title="Properties" />
    <PageHeader title="Properties" :subtitle="subtitle" />

    <DataTableKit
        class="mt-4"
        v-bind="kitProps"
        :columns="columns"
        :data="properties.data"
        :total="properties.total"
        :page="properties.current_page"
        :per-page="properties.per_page"
        :loading="pending"
        :busy="writing || deletePending"
        :action-error="writeError ?? error ?? tableErrorFrom(errors) ?? filterError"
        title="All properties"
        description="Addresses on file, whoever they belong to."
        search-placeholder="Search street, city or ZIP…"
        :filter-count="activeFilterCount"
        :has-active-filters="hasActiveFilters"
        :export-formats="canExport ? ['csv', 'xlsx', 'pdf'] : []"
        :export-href="canExport ? exportUrl : undefined"
        :row-state="rowState"
        :selection-label="selectionLabel"
        :can-bulk-delete="canBulkDelete"
        :can-bulk-restore="canBulkRestore"
        :empty-title="hasActiveFilters ? 'No properties match your filters' : 'No properties yet'"
        :empty-description="
            hasActiveFilters ? 'Try another search or remove a filter.' : 'Add the first property.'
        "
        @bulk-delete="bulk('bulk-delete', $event)"
        @bulk-restore="bulk('bulk-restore', $event)"
    >
        <template v-if="canCreate" #actions>
            <Button as-child class="h-9">
                <Link href="/properties/create">
                    <Plus class="size-4" aria-hidden="true" />
                    Add property
                </Link>
            </Button>
        </template>
        <template #filters>
            <CrudFilters
                :defs="filterDefs"
                :state="state"
                :disabled="pending"
                @change="setFilters"
            />
        </template>
        <template #cell-address="{ row }">
            <span class="flex min-w-0 flex-col items-start gap-0.5">
                <Link
                    v-if="canView"
                    :href="`/properties/${row.uuid}`"
                    class="text-surface-900 dark:text-surface-0 hover:text-aq-accent-text focus-visible:outline-aq-focus font-medium wrap-break-word transition-colors duration-150 focus-visible:outline-2 motion-reduce:transition-none"
                >
                    {{ street(row) }}
                </Link>
                <span v-else class="text-surface-900 dark:text-surface-0 font-medium">
                    {{ street(row) }}
                </span>
                <Tag v-if="row.deleted_at !== null" variant="destructive">Deleted</Tag>
            </span>
        </template>
        <template #cell-customers="{ row }">
            <span v-if="mainCustomer(row)" class="flex min-w-0 items-center gap-2">
                <span class="truncate">{{ mainCustomer(row)?.full_name }}</span>
                <Tag v-if="row.customers.length > 1" variant="outline">
                    +{{ row.customers.length - 1 }}
                </Tag>
            </span>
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
                :label="`Actions for ${row.full_address}`"
                :actions="actionsOf(row)"
            />
        </template>
        <template v-if="hasActiveFilters" #emptyAction>
            <Button variant="outline" size="lg" @click="reset">Clear all filters</Button>
        </template>
    </DataTableKit>

    <CrudDialog
        :open="pendingDelete !== null"
        title="Delete property?"
        description="The record is soft-deleted and can be restored later. Its customers stay on file."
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
