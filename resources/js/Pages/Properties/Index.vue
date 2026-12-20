<script setup lang="ts">
/** The property list. The URL owns search, filters, sort and page; the server applies them. */
import { computed } from 'vue';
import { Head, Link } from '@inertiajs/vue3';
import { Eye, MapPin, Pencil, Plus, RotateCcw, Trash2 } from '@lucide/vue';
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
import { cityLine, fullAddress } from '@/Modules/Customers/contact';
import { US_STATE_OPTIONS } from '@/Modules/Customers/states';
import { VIEWER_TIME_ZONE, withViewerZone } from '@/Modules/Customers/viewerZone';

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
    /* On a phone the address cell already carries the city line. */
    { accessorKey: 'city', header: 'City', hideBelow: 'sm', className: MUTED },
    { accessorKey: 'state', header: 'State', hideBelow: 'sm', className: MUTED },
    { accessorKey: 'zip_code', header: 'ZIP', hideBelow: 'md', className: `tabular-nums ${MUTED}` },
    {
        accessorKey: 'customers_count',
        header: 'People',
        sortable: false,
        align: 'right',
        hideBelow: 'md',
        className: `tabular-nums ${MUTED}`,
    },
    {
        accessorKey: 'created_at',
        header: 'Added',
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
    {
        key: 'created',
        label: 'Added',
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
} = useCrudTable({ endpoint: '/properties', defaults: tableDefaultsFrom(filters) });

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
        ['state', 'created_from', 'created_to', 'trashed']
            .map((key) => errors?.[key])
            .find(Boolean) ?? null,
);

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
                      onSelect: () => askDelete({ uuid: row.uuid, name: fullAddress(row) }),
                  },
              ]
            : []),
    ];
};
const actionsOf = useStableRowActions(() => properties.data, actionsFor);

const rowState = (row: Property): 'default' | 'deleted' =>
    row.deleted_at === null ? 'default' : 'deleted';
const selectionLabel = (row: Property): string => fullAddress(row);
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
        :error="error"
        :retryable="error !== null"
        :action-error="writeError ?? tableErrorFrom(errors) ?? filterError"
        @retry="retry"
        title="All properties"
        description="Addresses on file, whoever they belong to."
        search-placeholder="Search street, city or ZIP…"
        :filter-count="activeFilterCount"
        :has-active-filters="hasActiveFilters"
        :export-formats="canExport ? ['csv', 'xlsx', 'pdf'] : []"
        :export-href="canExport ? exportUrl : undefined"
        :row-state="rowState"
        :selection-label="selectionLabel"
        keep-selection-for-same-rows
        :can-bulk-delete="canBulkDelete"
        :can-bulk-restore="canBulkRestore"
        :empty-title="hasActiveFilters ? 'No properties match your filters' : 'No properties yet'"
        :empty-description="
            hasActiveFilters
                ? 'Try another search or remove a filter.'
                : canCreate
                  ? 'Add the first property together with its owner.'
                  : 'Properties appear here once the office adds them.'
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
                @change="applyFilters"
            />
        </template>
        <template #cell-address="{ row }">
            <span class="flex min-w-0 items-center gap-3">
                <span
                    aria-hidden="true"
                    class="bg-aq-accent/10 text-aq-accent-text grid size-9 shrink-0 place-items-center rounded-lg"
                >
                    <MapPin class="size-4" />
                </span>
                <span class="flex min-w-0 flex-col items-start gap-0.5">
                    <Link
                        v-if="canView"
                        :href="`/properties/${row.uuid}`"
                        class="text-surface-900 dark:text-surface-0 hover:text-aq-accent-text focus-visible:outline-aq-focus font-medium wrap-break-word transition-colors duration-150 focus-visible:outline-2 motion-reduce:transition-none"
                    >
                        {{ row.address }}
                    </Link>
                    <span v-else class="text-surface-900 dark:text-surface-0 font-medium">
                        {{ row.address }}
                    </span>
                    <span v-if="row.address2" :class="['text-xs', MUTED]">{{ row.address2 }}</span>
                    <!-- The City column is hidden on a phone, and streets repeat across cities. -->
                    <span :class="['text-xs sm:hidden', MUTED]">{{ cityLine(row) }}</span>
                    <Tag v-if="row.deleted_at !== null" variant="destructive">Deleted</Tag>
                </span>
            </span>
        </template>
        <template #cell-city="{ row }">
            <template v-if="row.city">{{ row.city }}</template>
            <NotSet v-else />
        </template>
        <template #cell-state="{ row }">
            <template v-if="row.state">{{ row.state }}</template>
            <NotSet v-else />
        </template>
        <template #cell-zip_code="{ row }">
            <template v-if="row.zip_code">{{ row.zip_code }}</template>
            <NotSet v-else />
        </template>
        <template #cell-customers_count="{ row }">
            {{ row.customers_count ?? 0 }}
        </template>
        <template #cell-created_at="{ row }">
            <template v-if="formatDateTime(row.created_at)">
                {{ formatDateTime(row.created_at) }}
            </template>
            <NotSet v-else />
        </template>
        <template #rowActions="{ row }">
            <DataTableRowActions
                :label="`Actions for ${fullAddress(row)}`"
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
