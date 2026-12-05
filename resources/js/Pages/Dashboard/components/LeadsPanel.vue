<script setup lang="ts">
/**
 * The dashboard's Table view, on the shared server-first kit. Page, search and
 * sort are local; region, source and stage are scope filters owned by the URL.
 * The period arrives as bounds and rides the request only.
 */
import { computed, shallowRef } from 'vue';
import { Eye, Pencil } from '@lucide/vue';
import CrudFilters from '@/Components/DataTable/CrudFilters.vue';
import DataTableKit from '@/Components/DataTable/DataTableKit.vue';
import DataTableRowActions, {
    type DataTableRowAction,
} from '@/Components/DataTable/DataTableRowActions.vue';
import { useStableRowActions } from '@/lib/row-actions';
import type { CrudFilterDef } from '@/lib/crud-filters';
import type { ServerTableSort } from '@/lib/data-table';
import {
    buildTableParams,
    countActiveFilters,
    type TableFilters,
    type TableState,
} from '@/lib/table';
import LeadCell from '@/Modules/LeadAppointment/components/LeadCell.vue';
import { leadColumns, type LeadRow } from '@/Modules/LeadAppointment/components/leadColumns';
import { useLeadsPanel } from '@/Modules/LeadAppointment/composables/useLeadsPanel';
import type { Option } from '../types';

const { options, filters, rangeFrom, rangeTo, canView, canUpdate, enabled } = defineProps<{
    options: { statuses: Option[]; sources: Option[]; regions: Option[] };
    /** Scope filters owned by the dashboard URL. */
    filters: TableFilters;
    rangeFrom: string;
    rangeTo: string;
    canView: boolean;
    canUpdate: boolean;
    /** A hidden pane must not fetch. */
    enabled: boolean;
}>();

const emit = defineEmits<{ filtersChange: [patch: TableFilters] }>();

const perPage = shallowRef(15);
const search = shallowRef('');
const sort = shallowRef<ServerTableSort | null>({ field: 'created_at', direction: 'desc' });

/*
 * A new period or scope is a new result set. The page number is remembered with
 * the scope it belongs to, so it resets by derivation: no request ever asks the
 * new window for the old page, wherever the filter was changed from.
 */
const scopeKey = computed(() => JSON.stringify([rangeFrom, rangeTo, filters]));
const pageState = shallowRef({ scope: '', page: 1 });
const page = computed(() => (pageState.value.scope === scopeKey.value ? pageState.value.page : 1));
const setPage = (next: number): void => {
    pageState.value = { scope: scopeKey.value, page: Math.max(1, next) };
};

const state = computed<TableState>(() => ({
    page: page.value,
    perPage: perPage.value,
    search: search.value,
    sort:
        sort.value === null
            ? null
            : { field: sort.value.field, order: sort.value.direction === 'desc' ? -1 : 1 },
    filters,
}));

const { rows, total, isPending, isFetching, isPlaceholderData, isError, retry } = useLeadsPanel(
    () =>
        buildTableParams({
            ...state.value,
            filters: { ...filters, date_from: rangeFrom, date_to: rangeTo },
        }),
    () => enabled,
);

const setPerPage = (next: number): void => {
    perPage.value = next;
    setPage(1);
};
const setSearch = (next: string): void => {
    search.value = next;
    setPage(1);
};
const setSort = (next: ServerTableSort | null): void => {
    sort.value = next;
    setPage(1);
};

const defs = computed<CrudFilterDef[]>(() => [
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
]);

const activeFilterCount = computed(() => countActiveFilters(filters));

const actionsFor = (row: LeadRow): DataTableRowAction[] => [
    ...(canView ? [{ label: 'View', icon: Eye, href: `/leads/${row.uuid}` }] : []),
    ...(canUpdate && row.deleted_at === null
        ? [{ label: 'Edit', icon: Pencil, href: `/leads/${row.uuid}/edit` }]
        : []),
];
const actionsOf = useStableRowActions(() => rows, actionsFor);
</script>

<template>
    <div :aria-busy="isPlaceholderData || undefined" class="flex min-w-0 flex-col gap-2">
        <p role="status" class="text-surface-600 dark:text-surface-300 text-xs font-medium">
            {{ isPlaceholderData ? 'Updating the table…' : '' }}
        </p>

        <DataTableKit
            :columns="leadColumns"
            :data="rows"
            :total="total"
            :page="page"
            :per-page="perPage"
            :search="search"
            :sort="sort"
            :loading="isPending && enabled"
            :error="isError ? 'The leads table could not be loaded.' : undefined"
            retryable
            title="All leads"
            description="The full filtered list for this period."
            search-placeholder="Search name, company, email, phone, address or city…"
            :filter-count="activeFilterCount"
            :has-active-filters="activeFilterCount > 0 || search.trim() !== ''"
            :export-formats="[]"
            :row-state="(row: LeadRow) => (row.deleted_at !== null ? 'deleted' : 'default')"
            empty-title="No leads match this view"
            empty-description="Adjust the filters, or create a lead to start the pipeline."
            @update:page="setPage"
            @update:per-page="setPerPage"
            @update:search="setSearch"
            @update:sort="setSort"
            @retry="retry"
        >
            <template #filters>
                <CrudFilters
                    :defs="defs"
                    :state="state"
                    :disabled="isFetching"
                    @change="emit('filtersChange', $event)"
                />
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
        </DataTableKit>
    </div>
</template>
