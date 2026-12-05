<script setup lang="ts">
/**
 * Lead listing on the shared table kit. The URL owns the table state; the server
 * applies the same filters to the rows and to the export.
 */
import { computed } from 'vue';
import { Head, Link } from '@inertiajs/vue3';
import { Eye, KanbanSquare, Pencil, Plus } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import CrudFilters from '@/Components/DataTable/CrudFilters.vue';
import DataTableKit from '@/Components/DataTable/DataTableKit.vue';
import DataTableRowActions, {
    type DataTableRowAction,
} from '@/Components/DataTable/DataTableRowActions.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { useStableRowActions } from '@/lib/row-actions';
import type { CrudFilterDef } from '@/lib/crud-filters';
import { useBulkActions, useCrudTable } from '@/lib/crud-table';
import { tableErrorFrom } from '@/lib/table';
import LeadCell from '@/Modules/LeadAppointment/components/LeadCell.vue';
import { leadColumns, type LeadRow } from '@/Modules/LeadAppointment/components/leadColumns';
import { useLeadAppointmentInvalidator } from '@/Modules/LeadAppointment/composables/useLeadAppointmentInvalidator';
import SavedViewsMenu from '@/Modules/SavedViews/components/SavedViewsMenu.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

type Option = { value: string; label: string };

const {
    rows,
    total,
    options,
    canCreate,
    canView,
    canUpdate,
    canExport,
    canBulkDelete,
    canBulkRestore,
    errors = undefined,
} = defineProps<{
    rows: LeadRow[];
    total: number;
    options: { statuses: Option[]; sources: Option[]; regions: Option[] };
    canCreate: boolean;
    canView: boolean;
    canUpdate: boolean;
    canExport: boolean;
    canBulkDelete: boolean;
    canBulkRestore: boolean;
    /** Inertia's 422 bag for a malformed table URL. */
    errors?: Record<string, string>;
}>();

const invalidate = useLeadAppointmentInvalidator();
const {
    state,
    pending,
    error,
    activeFilterCount,
    hasActiveFilters,
    setFilters,
    apply,
    reset,
    exportUrl,
    kitProps,
} = useCrudTable({
    endpoint: '/leads',
    defaults: { sort: { field: 'created_at', order: -1 } },
});

const {
    processing,
    error: bulkError,
    deleteRows,
    restoreRows,
} = useBulkActions({
    deleteUrl: canBulkDelete ? '/leads/bulk-delete' : undefined,
    restoreUrl: canBulkRestore ? '/leads/bulk-restore' : undefined,
    onSettled: invalidate,
});

const actionError = computed(() => bulkError.value ?? error.value ?? tableErrorFrom(errors));

const filters = computed<CrudFilterDef[]>(() => [
    {
        key: 'status',
        label: 'Stage',
        type: 'select',
        placeholder: 'Any stage',
        options: options.statuses,
    },
    {
        key: 'source',
        label: 'Source',
        type: 'select',
        placeholder: 'Any source',
        options: options.sources,
    },
    {
        key: 'region',
        label: 'Region',
        type: 'select',
        placeholder: 'Any region',
        options: options.regions,
    },
    {
        key: 'emergency',
        label: 'Priority',
        type: 'select',
        placeholder: 'Any priority',
        options: [
            { value: 'yes', label: 'Emergency' },
            { value: 'no', label: 'Standard' },
        ],
    },
    {
        key: 'record_state',
        label: 'Records',
        type: 'select',
        placeholder: 'Active',
        options: [
            { value: 'trashed', label: 'Trashed' },
            { value: 'all', label: 'All (incl. trashed)' },
        ],
    },
    { key: 'created', label: 'Created', type: 'date-range' },
    /* Won uses `converted_at`, not `created_at`. */
    {
        key: 'converted',
        label: 'Won date',
        type: 'date-range',
        fromKey: 'converted_from',
        toKey: 'converted_to',
    },
]);

const actionsFor = (row: LeadRow): DataTableRowAction[] => [
    ...(canView ? [{ label: 'View', icon: Eye, href: `/leads/${row.uuid}` }] : []),
    ...(canUpdate && row.deleted_at === null
        ? [{ label: 'Edit', icon: Pencil, href: `/leads/${row.uuid}/edit` }]
        : []),
];

const rowState = (row: LeadRow): 'default' | 'deleted' =>
    row.deleted_at !== null ? 'deleted' : 'default';
const selectionLabel = (row: LeadRow): string => `${row.full_name} (${row.phone ?? 'no phone'})`;
const actionsOf = useStableRowActions(() => rows, actionsFor);
</script>

<template>
    <Head title="Leads" />
    <PageHeader title="Leads" :subtitle="`${total} leads match the current view`">
        <template #actions>
            <Button as-child variant="outline" size="header" class="gap-2">
                <Link href="/leads/board">
                    <KanbanSquare class="size-4" aria-hidden="true" />
                    Pipeline board
                </Link>
            </Button>
            <Button v-if="canCreate" as-child size="header" class="gap-2">
                <Link href="/leads/create">
                    <Plus class="size-4" aria-hidden="true" />
                    Add lead
                </Link>
            </Button>
        </template>
    </PageHeader>

    <DataTableKit
        class="mt-6"
        v-bind="kitProps"
        :columns="leadColumns"
        :data="rows"
        :total="total"
        :loading="pending"
        :busy="processing"
        :action-error="actionError"
        title="All leads"
        description="Meta Ads, website and staff-entered leads, from first contact to inspection."
        search-placeholder="Search name, company, email, phone, address or city…"
        :filter-count="activeFilterCount"
        :has-active-filters="hasActiveFilters"
        :export-formats="canExport ? ['csv', 'xlsx', 'pdf'] : []"
        :export-href="canExport ? exportUrl : undefined"
        :row-state="rowState"
        :selection-label="selectionLabel"
        :can-bulk-delete="canBulkDelete"
        :can-bulk-restore="canBulkRestore"
        empty-title="No leads yet"
        empty-description="A Meta Ads lead, a website form or a staff entry will appear here."
        @bulk-delete="deleteRows"
        @bulk-restore="restoreRows"
    >
        <template #filters>
            <CrudFilters :defs="filters" :state="state" :disabled="pending" @change="setFilters" />
        </template>
        <template #views>
            <SavedViewsMenu resource="leads" :state="state" @apply="apply" />
        </template>
        <template
            v-for="column in leadColumns"
            :key="column.accessorKey"
            #[`cell-${column.accessorKey}`]="{ row }"
        >
            <LeadCell :column="column.accessorKey" :row="row" />
        </template>
        <template #rowActions="{ row }">
            <DataTableRowActions
                :label="`Actions for ${row.full_name}`"
                :actions="actionsOf(row)"
            />
        </template>
        <template v-if="hasActiveFilters" #emptyAction>
            <Button variant="outline" @click="reset">Clear filters</Button>
        </template>
    </DataTableKit>
</template>
