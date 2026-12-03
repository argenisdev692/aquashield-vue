<script setup lang="ts">
/**
 * Read-only audit trail on the shared table kit. The URL owns search, filters,
 * sort and page; there are no bulk actions, so no checkbox column.
 */
import { computed } from 'vue';
import { Head } from '@inertiajs/vue3';
import { Eye } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import CrudFilters from '@/Components/DataTable/CrudFilters.vue';
import DataTableKit from '@/Components/DataTable/DataTableKit.vue';
import DataTableRowActions from '@/Components/DataTable/DataTableRowActions.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Tag } from '@/Components/ui/tag';
import type { CrudFilterDef } from '@/lib/crud-filters';
import { useCrudTable } from '@/lib/crud-table';
import type { SimpleColumn } from '@/lib/data-table';
import { formatDateTime } from '@/lib/date';
import { tableErrorFrom, type TableFilters } from '@/lib/table';
import SavedViewsMenu from '@/Modules/SavedViews/components/SavedViewsMenu.vue';
import { eventSeverity } from './event-severity';

defineOptions({ layout: AppLayout });

type ActivityEntry = Modules.ActivityLog.Data.ActivityEntryData;

const {
    rows,
    total,
    canView = false,
    canExport = false,
    errors = undefined,
} = defineProps<{
    rows: ActivityEntry[];
    total: number;
    canView?: boolean;
    canExport?: boolean;
    /** Inertia's 422 bag for a malformed table URL. */
    errors?: Record<string, string>;
}>();

// Only created_at, event and log_name are server-sortable.
const columns: SimpleColumn<ActivityEntry>[] = [
    { accessorKey: 'event', header: 'Event', className: 'whitespace-nowrap' },
    {
        accessorKey: 'description',
        header: 'Description',
        sortable: false,
        className: 'max-w-[320px]',
        hideBelow: 'xl',
    },
    { accessorKey: 'log_name', header: 'Log', className: 'whitespace-nowrap', hideBelow: 'md' },
    {
        accessorKey: 'causer_name',
        header: 'Causer',
        sortable: false,
        className: 'whitespace-nowrap',
        hideBelow: 'md',
    },
    {
        accessorKey: 'created_at',
        header: 'Recorded',
        align: 'right',
        width: 'w-44',
        className: 'whitespace-nowrap tabular-nums',
        hideBelow: 'sm',
    },
];

const filters: CrudFilterDef[] = [
    { key: 'log_name', label: 'Log (exact)', type: 'text', placeholder: 'backups' },
    { key: 'event', label: 'Event', type: 'text', placeholder: 'backup.quarantined' },
    { key: 'recorded', label: 'Recorded', type: 'date-range' },
];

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
    endpoint: '/activity',
    defaults: { sort: { field: 'created_at', order: -1 } },
});

const actionError = computed(() => error.value ?? tableErrorFrom(errors));

/*
 * The date inputs are calendar dates in the viewer's zone; the zone travels with
 * them so the server can turn a local day into UTC instants.
 */
const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

const applyFilters = (patch: TableFilters): void => {
    const from = 'date_from' in patch ? patch.date_from : state.value.filters.date_from;
    const to = 'date_to' in patch ? patch.date_to : state.value.filters.date_to;

    setFilters({ ...patch, timezone: from || to ? timezone : null });
};
</script>

<template>
    <Head title="Activity log" />
    <PageHeader title="Activity log" />

    <DataTableKit
        class="mt-6"
        v-bind="kitProps"
        :columns="columns"
        :data="rows"
        :total="total"
        :per-page-options="[10, 15, 25, 50, 100]"
        :loading="pending"
        :action-error="actionError"
        title="Recorded events"
        description="Read-only audit trail. Entries are append-only and retained per the audit policy."
        :filter-count="activeFilterCount"
        :has-active-filters="hasActiveFilters"
        :export-formats="canExport ? ['csv', 'xlsx', 'pdf'] : []"
        :export-href="canExport ? exportUrl : undefined"
    >
        <template #filters>
            <CrudFilters
                :defs="filters"
                :state="state"
                :disabled="pending"
                @change="applyFilters"
            />
        </template>
        <template #views>
            <SavedViewsMenu resource="activity" :state="state" @apply="apply" />
        </template>
        <template #cell-event="{ row }">
            <Tag :variant="eventSeverity(row.event)">{{ row.event }}</Tag>
        </template>
        <template #cell-description="{ row }">
            <span class="block truncate" :title="row.description">{{ row.description }}</span>
        </template>
        <template #cell-created_at="{ row }">{{ formatDateTime(row.created_at) }}</template>
        <template v-if="canView" #rowActions="{ row }">
            <DataTableRowActions
                :label="`View entry ${row.event}`"
                :actions="[{ label: 'View', icon: Eye, href: `/activity/${row.uuid}` }]"
            />
        </template>
        <template v-if="hasActiveFilters" #emptyAction>
            <Button variant="outline" @click="reset">Clear filters</Button>
        </template>
    </DataTableKit>
</template>
