<script setup lang="ts">
/** The list screen of every reference catalogue. The URL owns the table state. */
import { computed, shallowRef } from 'vue';
import { Link, router } from '@inertiajs/vue3';
import { Eye, Pencil, Plus, RotateCcw, Trash2 } from '@lucide/vue';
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
import { useStableRowActions } from '@/lib/row-actions';
import type { CrudFilterDef } from '@/lib/crud-filters';
import { useCrudTable } from '@/lib/crud-table';
import type { SimpleColumn } from '@/lib/data-table';
import { formatDateTime } from '@/lib/date';
import { interruptibleWriteHandlers } from '@/lib/inertia-errors';
import { tableDefaultsFrom, tableErrorFrom } from '@/lib/table';
import {
    catalogName,
    type CatalogDefinition,
    type CatalogPage,
    type CatalogRecord,
} from '../definitions';
import CatalogValue from './CatalogValue.vue';

defineOptions({ inheritAttrs: false });

const {
    catalog,
    records,
    filters,
    canCreate,
    canView,
    canUpdate,
    canDelete,
    canRestore,
    canBulkDelete,
    canBulkRestore,
    errors = undefined,
} = defineProps<{
    catalog: CatalogDefinition;
    records: CatalogPage;
    filters: { search: string | null; trashed: boolean; sort: string; perPage: number };
    canCreate: boolean;
    canView: boolean;
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
    canBulkDelete: boolean;
    canBulkRestore: boolean;
    /** Inertia's shared validation bag for a malformed table URL. */
    errors?: Record<string, string>;
}>();

/* A definition is constant for the life of a screen, so none of this is reactive. */
const base = `/${catalog.resource}`;
const sortable = new Set(catalog.sortable);
const columnFields = catalog.fields.filter((field) => field.column === true);
const MUTED = 'text-surface-600 dark:text-surface-300';

const columns: SimpleColumn<CatalogRecord>[] = [
    {
        accessorKey: catalog.nameKey,
        header: catalog.nameLabel,
        hidable: false,
        className: 'min-w-48',
    },
    ...columnFields.map((field) => ({
        accessorKey: field.key,
        header: field.label,
        sortable: sortable.has(field.key),
        className: `max-w-72 ${MUTED}`,
    })),
    {
        accessorKey: 'created_at',
        header: 'Created',
        align: 'right',
        width: 'w-38',
        className: `whitespace-nowrap tabular-nums ${MUTED}`,
    },
];

const filterDefs: CrudFilterDef[] = [
    ...catalog.fields.flatMap((field): CrudFilterDef[] =>
        field.filterAllLabel === undefined
            ? []
            : [
                  {
                      key: field.key,
                      label: field.label,
                      type: 'select',
                      placeholder: field.filterAllLabel,
                      options: [...(field.options ?? [])],
                  },
              ],
    ),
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
    kitProps,
} = useCrudTable({ endpoint: base, defaults: tableDefaultsFrom(filters) });

const subtitle = computed(() => {
    const matches = records.total === 1 ? 'record matches' : 'records match';
    const scope = filters.trashed
        ? 'Showing deleted records only.'
        : 'Deleted records are excluded.';

    return `${records.total} ${matches} the current view. ${scope}`;
});

/* This screen's own filter keys: a refused one must not pass off the previous rows. */
const filterError = computed(
    () => filterDefs.map((def) => errors?.[def.key]).find(Boolean) ?? null,
);

const pendingDelete = shallowRef<CatalogRecord | null>(null);
const deletePending = shallowRef(false);
const deleteError = shallowRef<string | null>(null);
/* One row or bulk write at a time; the rows stay on screen while it runs. */
const writing = shallowRef(false);
const writeError = shallowRef<string | null>(null);

const write = (method: 'post' | 'patch', url: string, data: { uuids?: string[] } = {}): void => {
    if (writing.value) {
        return;
    }

    writing.value = true;
    writeError.value = null;
    router[method](url, data, {
        preserveScroll: true,
        ...interruptibleWriteHandlers((message) => {
            writeError.value = message;
        }),
        onFinish: () => {
            writing.value = false;
        },
    });
};

const bulk = (action: 'bulk-delete' | 'bulk-restore', rows: CatalogRecord[]): void =>
    write('post', `${base}/${action}`, { uuids: rows.map((row) => row.uuid) });

const askDelete = (row: CatalogRecord): void => {
    writeError.value = null;
    deleteError.value = null;
    pendingDelete.value = row;
};

const confirmDelete = (): void => {
    const target = pendingDelete.value;

    // A second write would cancel the one still in flight.
    if (target === null || deletePending.value || writing.value) {
        return;
    }

    deletePending.value = true;
    deleteError.value = null;
    router.delete(`${base}/${target.uuid}`, {
        preserveScroll: true,
        ...interruptibleWriteHandlers((message) => {
            deleteError.value = message;
        }, `The ${catalog.singular} could not be deleted. Try again.`),
        onSuccess: () => {
            pendingDelete.value = null;
        },
        onFinish: () => {
            deletePending.value = false;
        },
    });
};

const actionsFor = (row: CatalogRecord): DataTableRowAction[] => {
    const live = row.deleted_at === null;

    return [
        ...(canView ? [{ label: 'View', icon: Eye, href: `${base}/${row.uuid}` }] : []),
        ...(canUpdate && live
            ? [{ label: 'Edit', icon: Pencil, href: `${base}/${row.uuid}/edit` }]
            : []),
        ...(canRestore && !live
            ? [
                  {
                      label: 'Restore',
                      icon: RotateCcw,
                      onSelect: () => write('patch', `${base}/${row.uuid}/restore`),
                  },
              ]
            : []),
        ...(canDelete && live
            ? [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: () => askDelete(row) }]
            : []),
    ];
};

const rowState = (row: CatalogRecord): 'default' | 'deleted' =>
    row.deleted_at !== null ? 'deleted' : 'default';
const selectionLabel = (row: CatalogRecord): string => catalogName(catalog, row);
const actionsOf = useStableRowActions(() => records.data, actionsFor);
</script>

<template>
    <PageHeader :title="catalog.title" :subtitle="subtitle" />

    <DataTableKit
        class="mt-4"
        v-bind="kitProps"
        :columns="columns"
        :data="records.data"
        :total="records.total"
        :page="records.current_page"
        :per-page="records.per_page"
        :loading="pending"
        :busy="writing || deletePending"
        :error="error"
        :retryable="error !== null"
        :action-error="writeError ?? tableErrorFrom(errors) ?? filterError"
        @retry="retry"
        :title="`All ${catalog.plural}`"
        :description="catalog.description ?? 'Reference list used when a claim is taken.'"
        :search-placeholder="`Search ${catalog.plural}…`"
        :filter-count="activeFilterCount"
        :has-active-filters="hasActiveFilters"
        :export-formats="[]"
        :row-state="rowState"
        :selection-label="selectionLabel"
        :can-bulk-delete="canBulkDelete"
        :can-bulk-restore="canBulkRestore"
        :delete-description="
            catalog.deleteNote ?? 'Selected records are soft-deleted and can be restored later.'
        "
        :empty-title="
            hasActiveFilters
                ? `No ${catalog.plural} match your filters`
                : `No ${catalog.plural} yet`
        "
        :empty-description="
            hasActiveFilters
                ? 'Try another search or remove a filter.'
                : `Create the first ${catalog.singular}.`
        "
        @bulk-delete="bulk('bulk-delete', $event)"
        @bulk-restore="bulk('bulk-restore', $event)"
    >
        <template v-if="canCreate" #actions>
            <Button as-child class="h-9">
                <Link :href="`${base}/create`">
                    <Plus class="size-4" aria-hidden="true" />
                    Add {{ catalog.singular }}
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
        <template #[`cell-${catalog.nameKey}`]="{ row }">
            <span class="flex min-w-0 flex-col items-start">
                <span class="text-surface-900 dark:text-surface-0 truncate font-medium">
                    {{ catalogName(catalog, row) }}
                </span>
                <Tag v-if="row.deleted_at !== null" variant="destructive">Deleted</Tag>
            </span>
        </template>
        <template v-for="field in columnFields" :key="field.key" #[`cell-${field.key}`]="{ row }">
            <span class="block truncate" :title="row[field.key] ?? undefined">
                <CatalogValue :field="field" :value="row[field.key]" />
            </span>
        </template>
        <template #cell-created_at="{ row }">
            <template v-if="formatDateTime(row.created_at)">
                {{ formatDateTime(row.created_at) }}
            </template>
            <NotSet v-else />
        </template>
        <template #rowActions="{ row }">
            <DataTableRowActions
                :label="`Actions for ${catalogName(catalog, row)}`"
                :actions="actionsOf(row)"
            />
        </template>
        <template v-if="hasActiveFilters" #emptyAction>
            <Button variant="outline" size="lg" @click="reset">Clear all filters</Button>
        </template>
    </DataTableKit>

    <CrudDialog
        :open="pendingDelete !== null"
        :title="`Delete ${catalog.singular}?`"
        :description="catalog.deleteNote ?? 'The record is soft-deleted and can be restored later.'"
        confirm-label="Delete"
        confirm-variant="destructive"
        :loading="deletePending"
        :confirm-disabled="writing"
        :error="deleteError"
        @update:open="(next) => !next && (pendingDelete = null)"
        @confirm="confirmDelete"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">
            {{ pendingDelete === null ? '' : catalogName(catalog, pendingDelete) }}
        </p>
    </CrudDialog>
</template>
