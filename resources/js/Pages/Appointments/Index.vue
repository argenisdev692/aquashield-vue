<script setup lang="ts">
/**
 * The visit list on the shared table kit. The URL owns the table state; the
 * server applies the same filters to the rows and to the export.
 */
import { computed, shallowRef } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import { CalendarPlus, Eye, Pencil, RotateCcw, Trash2 } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import CrudFilters from '@/Components/DataTable/CrudFilters.vue';
import DataTableKit from '@/Components/DataTable/DataTableKit.vue';
import DataTableRowActions, {
    type DataTableRowAction,
} from '@/Components/DataTable/DataTableRowActions.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Tag } from '@/Components/ui/tag';
import { useStableRowActions } from '@/lib/row-actions';
import type { CrudFilterDef } from '@/lib/crud-filters';
import { useBulkActions, useCrudTable } from '@/lib/crud-table';
import type { SimpleColumn } from '@/lib/data-table';
import { formatDateTime } from '@/lib/date';
import { writeFailureHandlers } from '@/lib/inertia-errors';
import { tableErrorFrom } from '@/lib/table';
import { useLeadAppointmentInvalidator } from '@/Modules/LeadAppointment/composables/useLeadAppointmentInvalidator';
import SavedViewsMenu from '@/Modules/SavedViews/components/SavedViewsMenu.vue';
import { canReschedule, humanize, statusVariant } from './components/appointmentDisplay';

defineOptions({ layout: AppLayout, inheritAttrs: false });

type AppointmentRow = Modules.LeadAppointment.Application.Dtos.AppointmentData;
type Option = { value: string; label: string };

const {
    rows,
    total,
    options,
    canCreate,
    canView,
    canUpdate,
    canDelete,
    canRestore,
    canExport,
    canBulkDelete,
    canBulkRestore,
    errors = undefined,
} = defineProps<{
    rows: AppointmentRow[];
    total: number;
    options: { statuses: Option[]; kinds: Option[]; regions: Option[] };
    canCreate: boolean;
    canView: boolean;
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
    canExport: boolean;
    canBulkDelete: boolean;
    canBulkRestore: boolean;
    errors?: Record<string, string>;
}>();

const columns: SimpleColumn<AppointmentRow>[] = [
    {
        accessorKey: 'customer_name',
        header: 'Customer',
        sortable: false,
        hidable: false,
        className: 'min-w-[180px] max-w-[260px]',
    },
    {
        accessorKey: 'starts_at_local',
        header: 'When',
        sortKey: 'starts_at',
        className: 'whitespace-nowrap tabular-nums',
    },
    {
        accessorKey: 'kind',
        header: 'Kind',
        sortKey: 'kind',
        className: 'whitespace-nowrap',
        hideBelow: 'sm',
    },
    { accessorKey: 'status', header: 'Status', sortKey: 'status', className: 'whitespace-nowrap' },
    {
        accessorKey: 'address_line',
        header: 'Property',
        sortable: false,
        className: 'max-w-[220px]',
        hideBelow: 'lg',
    },
    {
        accessorKey: 'region',
        header: 'Region',
        sortable: false,
        className: 'whitespace-nowrap',
        hideBelow: 'md',
    },
    {
        accessorKey: 'created_at',
        header: 'Created',
        sortKey: 'created_at',
        align: 'right',
        width: 'w-38',
        className: 'whitespace-nowrap tabular-nums text-surface-600 dark:text-surface-300',
        hideBelow: 'xl',
    },
];

const filters = computed<CrudFilterDef[]>(() => [
    {
        key: 'status',
        label: 'Status',
        type: 'select',
        placeholder: 'Any status',
        options: options.statuses,
    },
    { key: 'kind', label: 'Kind', type: 'select', placeholder: 'Any kind', options: options.kinds },
    /* The dashboard visit KPIs exclude cancelled and no-show; keep that visible. */
    {
        key: 'scheduled_only',
        label: 'Visit state',
        type: 'select',
        placeholder: 'Include cancelled',
        options: [{ value: '1', label: 'Scheduled only' }],
    },
    {
        key: 'region',
        label: 'Region',
        type: 'select',
        placeholder: 'Any region',
        options: options.regions,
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
    { key: 'date', label: 'Visit date', type: 'date-range' },
]);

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
    endpoint: '/appointments',
    defaults: { sort: { field: 'starts_at', order: 1 } },
});

const {
    processing,
    error: bulkError,
    deleteRows,
    restoreRows,
} = useBulkActions({
    deleteUrl: canBulkDelete ? '/appointments/bulk-delete' : undefined,
    restoreUrl: canBulkRestore ? '/appointments/bulk-restore' : undefined,
    onSettled: invalidate,
});

const pendingDelete = shallowRef<AppointmentRow | null>(null);
const deleting = shallowRef(false);
const deleteError = shallowRef<string | null>(null);
const restoring = shallowRef(false);
const restoreError = shallowRef<string | null>(null);

const restore = (row: AppointmentRow): void => {
    if (restoring.value) {
        return;
    }

    restoring.value = true;
    restoreError.value = null;
    router.patch(
        `/appointments/${row.uuid}/restore`,
        {},
        {
            preserveScroll: true,
            ...writeFailureHandlers((message) => {
                restoreError.value = message;
            }, 'The appointment could not be restored. Try again.'),
            onSuccess: invalidate,
            onFinish: () => {
                restoring.value = false;
            },
        },
    );
};

const askDelete = (row: AppointmentRow): void => {
    deleteError.value = null;
    pendingDelete.value = row;
};

const confirmDelete = (): void => {
    const target = pendingDelete.value;

    if (target === null || deleting.value) {
        return;
    }

    deleting.value = true;
    deleteError.value = null;
    router.delete(`/appointments/${target.uuid}`, {
        preserveScroll: true,
        ...writeFailureHandlers((message) => {
            deleteError.value = message;
        }, 'The appointment could not be deleted. Try again.'),
        onSuccess: () => {
            pendingDelete.value = null;
            invalidate();
        },
        onFinish: () => {
            deleting.value = false;
        },
    });
};

const actionsFor = (row: AppointmentRow): DataTableRowAction[] => {
    const live = row.deleted_at === null;

    return [
        ...(canView ? [{ label: 'View', icon: Eye, href: `/appointments/${row.uuid}` }] : []),
        ...(canUpdate && live && canReschedule(row.status)
            ? [{ label: 'Reschedule', icon: Pencil, href: `/appointments/${row.uuid}/edit` }]
            : []),
        ...(canRestore && !live
            ? [{ label: 'Restore', icon: RotateCcw, onSelect: () => restore(row) }]
            : []),
        ...(canDelete && live
            ? [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: () => askDelete(row) }]
            : []),
    ];
};

const when = (row: AppointmentRow): string =>
    formatDateTime(row.starts_at_local, 'en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: row.timezone,
    });

const rowState = (row: AppointmentRow): 'default' | 'deleted' =>
    row.deleted_at !== null ? 'deleted' : 'default';
const selectionLabel = (row: AppointmentRow): string => `${row.customer_name} (${row.kind})`;
const actionsOf = useStableRowActions(() => rows, actionsFor);
</script>

<template>
    <Head title="Appointments" />
    <PageHeader title="Appointments" :subtitle="`${total} appointments match the current view`">
        <template #actions>
            <Button v-if="canCreate" as-child size="header" class="gap-2">
                <Link href="/appointments/create">
                    <CalendarPlus class="size-4" aria-hidden="true" />
                    Schedule visit
                </Link>
            </Button>
        </template>
    </PageHeader>

    <DataTableKit
        class="mt-6"
        v-bind="kitProps"
        :columns="columns"
        :data="rows"
        :total="total"
        :loading="pending"
        :busy="processing || deleting || restoring"
        :action-error="bulkError ?? restoreError ?? error ?? tableErrorFrom(errors)"
        title="All appointments"
        description="Inspections, estimates and job visits, from request to completion."
        search-placeholder="Search customer, phone, email or notes…"
        :filter-count="activeFilterCount"
        :has-active-filters="hasActiveFilters"
        :export-formats="canExport ? ['csv', 'xlsx', 'pdf'] : []"
        :export-href="canExport ? exportUrl : undefined"
        :row-state="rowState"
        :selection-label="selectionLabel"
        :can-bulk-delete="canBulkDelete"
        :can-bulk-restore="canBulkRestore"
        empty-title="No appointments yet"
        empty-description="A visit scheduled from a lead or the dashboard calendar appears here."
        @bulk-delete="deleteRows"
        @bulk-restore="restoreRows"
    >
        <template #filters>
            <CrudFilters :defs="filters" :state="state" :disabled="pending" @change="setFilters" />
        </template>
        <template #views>
            <SavedViewsMenu resource="appointments" :state="state" @apply="apply" />
        </template>
        <template #cell-customer_name="{ row }">
            <span class="flex min-w-0 flex-col">
                <span class="flex min-w-0 items-center gap-2">
                    <span class="text-surface-900 dark:text-surface-0 truncate font-medium">
                        {{ row.customer_name }}
                    </span>
                    <Tag v-if="row.deleted_at !== null" variant="destructive">Deleted</Tag>
                </span>
                <span class="text-surface-500 dark:text-surface-300 truncate text-xs">
                    {{ row.customer_phone ?? row.customer_email ?? 'No contact details' }}
                </span>
            </span>
        </template>
        <template #cell-starts_at_local="{ row }">
            <span class="flex flex-col">
                <span class="text-surface-700 dark:text-surface-200">{{ when(row) }}</span>
                <span class="text-surface-500 dark:text-surface-300 text-xs">
                    {{ row.timezone }}
                </span>
            </span>
        </template>
        <template #cell-kind="{ row }">{{ humanize(row.kind) }}</template>
        <template #cell-status="{ row }">
            <Tag :variant="statusVariant(row.status)">{{ humanize(row.status) }}</Tag>
        </template>
        <template #cell-address_line="{ row }">
            <span class="text-surface-600 dark:text-surface-300 block truncate">
                {{ row.address_line || '—' }}
            </span>
        </template>
        <template #cell-region="{ row }">{{ row.region ? humanize(row.region) : '—' }}</template>
        <template #cell-created_at="{ row }">{{ formatDateTime(row.created_at) || '—' }}</template>
        <template #rowActions="{ row }">
            <DataTableRowActions
                :label="`Actions for ${row.customer_name}`"
                :actions="actionsOf(row)"
            />
        </template>
        <template v-if="hasActiveFilters" #emptyAction>
            <Button variant="outline" @click="reset">Clear filters</Button>
        </template>
    </DataTableKit>

    <CrudDialog
        :open="pendingDelete !== null"
        title="Delete this appointment?"
        :description="
            pendingDelete === null
                ? undefined
                : `${pendingDelete.customer_name} moves to the trash. The record can be restored from the deleted view.`
        "
        confirm-label="Delete appointment"
        confirm-variant="destructive"
        :loading="deleting"
        :error="deleteError"
        @update:open="(next) => !next && (pendingDelete = null)"
        @confirm="confirmDelete"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">
            The calendar slot is freed and the lead's status is not changed.
        </p>
    </CrudDialog>
</template>
