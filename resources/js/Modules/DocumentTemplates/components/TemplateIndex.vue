<script setup lang="ts">
/** The list screen of the three template kinds. The URL owns the table state. */
import { computed, shallowRef } from 'vue';
import { Link, router } from '@inertiajs/vue3';
import { Download, Eye, Pencil, Plus, RotateCcw, Trash2 } from '@lucide/vue';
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
import { templateOwner, type TemplateKindDefinition } from '../kinds';

defineOptions({ inheritAttrs: false });

type Template = Modules.DocumentTemplates.Data.DocumentTemplateData;

const {
    kind,
    templates,
    filters,
    types,
    owners = [],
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
    kind: TemplateKindDefinition;
    templates: Modules.DocumentTemplates.Data.DocumentTemplateCollectionData;
    filters: Modules.DocumentTemplates.Data.DocumentTemplateFilterData;
    /** The types in use, for the type filter. */
    types: string[];
    /** The alliance companies or public adjusters to filter by; empty when not offered. */
    owners?: Shared.Application.DTOs.SelectOptionData[];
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

/* A definition is constant for the life of a screen, so none of this is reactive. */
const base = `/${kind.resource}`;
const MUTED = 'text-surface-600 dark:text-surface-300';

/* The row carries the owner under the same key as the list filter. */
const ownerColumns: SimpleColumn<Template>[] =
    kind.owner === null
        ? []
        : [
              {
                  accessorKey: kind.owner.filterKey,
                  header: kind.owner.label,
                  sortable: false,
                  hideBelow: 'md',
                  className: MUTED,
              },
          ];

const columns: SimpleColumn<Template>[] = [
    { accessorKey: 'template_name', header: 'Name', hidable: false, className: 'min-w-56' },
    { accessorKey: 'template_type', header: 'Type', hideBelow: 'sm', className: MUTED },
    ...ownerColumns,
    {
        accessorKey: 'file_extension',
        header: 'File',
        sortable: false,
        width: 'w-24',
        hideBelow: 'lg',
    },
    {
        accessorKey: 'created_at',
        header: 'Created',
        align: 'right',
        width: 'w-38',
        hideBelow: 'lg',
        className: `whitespace-nowrap tabular-nums ${MUTED}`,
    },
];

const filterDefs = computed<CrudFilterDef[]>(() => [
    {
        key: 'type',
        label: 'Type',
        type: 'select',
        placeholder: 'All types',
        options: types.map((type) => ({ value: type, label: type })),
    },
    ...(kind.owner !== null && owners.length > 0
        ? [
              {
                  key: kind.owner.filterKey,
                  label: kind.owner.label,
                  type: 'select' as const,
                  placeholder: `Any ${kind.owner.label.toLowerCase()}`,
                  searchable: true,
                  options: owners.map((owner) => ({ value: owner.value, label: owner.label })),
              },
          ]
        : []),
    {
        key: 'created',
        label: 'Created',
        type: 'date-range',
        fromKey: 'date_from',
        toKey: 'date_to',
    },
    {
        key: 'trashed',
        label: 'Records',
        type: 'select',
        placeholder: 'Active only',
        options: [{ value: '1', label: 'Deleted only' }],
    },
]);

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
} = useCrudTable({ endpoint: base, defaults: tableDefaultsFrom(filters) });

const subtitle = computed(() => {
    const matches = templates.total === 1 ? 'template matches' : 'templates match';
    const scope = filters.trashed
        ? 'Showing deleted templates only.'
        : 'Deleted templates are excluded.';

    return `${templates.total} ${matches} the current view. ${scope}`;
});

/* This screen's own filter keys: a refused one must not pass off the previous rows. */
const filterError = computed(
    () =>
        ['type', kind.owner?.filterKey, 'date_from', 'date_to', 'trashed']
            .map((key) => (key === undefined ? undefined : errors?.[key]))
            .find(Boolean) ?? null,
);

const pendingDelete = shallowRef<Template | null>(null);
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

const bulk = (action: 'bulk-delete' | 'bulk-restore', rows: Template[]): void =>
    write('post', `${base}/${action}`, { uuids: rows.map((row) => row.uuid) });

const askDelete = (row: Template): void => {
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
        }, `The ${kind.singular} could not be deleted. Try again.`),
        onSuccess: () => {
            pendingDelete.value = null;
        },
        onFinish: () => {
            deletePending.value = false;
        },
    });
};

/* The route answers with a redirect to a short-lived signed link, so the browser
 * follows it as a download. An Inertia visit would try to read it as a page. */
const download = (row: Template): void => {
    window.location.assign(`${base}/${row.uuid}/download`);
};

const actionsFor = (row: Template): DataTableRowAction[] => {
    const live = row.deleted_at === null;

    return [
        ...(canView ? [{ label: 'View', icon: Eye, href: `${base}/${row.uuid}` }] : []),
        ...(canView && live
            ? [{ label: 'Download', icon: Download, onSelect: () => download(row) }]
            : []),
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

const rowState = (row: Template): 'default' | 'deleted' =>
    row.deleted_at !== null ? 'deleted' : 'default';
const selectionLabel = (row: Template): string => row.template_name;

const NAME_LINK =
    'text-surface-900 hover:text-aq-accent-text focus-visible:outline-aq-focus dark:text-surface-0 rounded-sm font-medium underline-offset-2 transition-colors duration-150 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none';
/* Stable per page of rows, so a dialog opening does not re-render every row menu. */
const actionsOf = useStableRowActions(() => templates.data, actionsFor);
</script>

<template>
    <PageHeader :title="kind.title" :subtitle="subtitle" />

    <DataTableKit
        class="mt-4"
        v-bind="kitProps"
        :columns="columns"
        :data="templates.data"
        :total="templates.total"
        :page="templates.current_page"
        :per-page="templates.per_page"
        :loading="pending"
        :busy="writing || deletePending"
        :error="error"
        :retryable="error !== null"
        :action-error="writeError ?? tableErrorFrom(errors) ?? filterError"
        @retry="retry"
        :title="`All ${kind.plural}`"
        :description="kind.description"
        :search-placeholder="`Search ${kind.plural}…`"
        :filter-count="activeFilterCount"
        :has-active-filters="hasActiveFilters"
        :export-formats="canExport ? ['csv', 'xlsx', 'pdf'] : []"
        :export-href="canExport ? exportUrl : undefined"
        :row-state="rowState"
        :selection-label="selectionLabel"
        :can-bulk-delete="canBulkDelete"
        :can-bulk-restore="canBulkRestore"
        :delete-description="`Selected ${kind.plural} are soft-deleted and can be restored later.`"
        :empty-title="
            hasActiveFilters ? `No ${kind.plural} match your filters` : `No ${kind.plural} yet`
        "
        :empty-description="
            hasActiveFilters
                ? 'Try another search or remove a filter.'
                : `Upload the first ${kind.singular}.`
        "
        @bulk-delete="bulk('bulk-delete', $event)"
        @bulk-restore="bulk('bulk-restore', $event)"
    >
        <template v-if="canCreate" #actions>
            <Button as-child class="h-9">
                <Link :href="`${base}/create`">
                    <Plus class="size-4" aria-hidden="true" />
                    Add {{ kind.singular }}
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
        <template #cell-template_name="{ row }">
            <span class="flex min-w-0 flex-col items-start gap-1">
                <Link v-if="canView" :href="`${base}/${row.uuid}`" :class="NAME_LINK">
                    {{ row.template_name }}
                </Link>
                <span v-else class="text-surface-900 dark:text-surface-0 font-medium">
                    {{ row.template_name }}
                </span>
                <span v-if="row.template_description" :class="`text-xs ${MUTED}`">
                    {{ row.template_description }}
                </span>
                <Tag v-if="row.deleted_at !== null" variant="destructive">Deleted</Tag>
            </span>
        </template>
        <template v-if="kind.owner !== null" #[`cell-${kind.owner.filterKey}`]="{ row }">
            <template v-if="templateOwner(kind, row)">{{
                templateOwner(kind, row)?.label
            }}</template>
            <NotSet v-else />
        </template>
        <template #cell-file_extension="{ row }">
            <Tag variant="outline" class="uppercase">{{ row.file_extension }}</Tag>
        </template>
        <template #cell-created_at="{ row }">
            <template v-if="formatDateTime(row.created_at)">
                {{ formatDateTime(row.created_at) }}
            </template>
            <NotSet v-else />
        </template>
        <template #rowActions="{ row }">
            <DataTableRowActions
                :label="`Actions for ${row.template_name}`"
                :actions="actionsOf(row)"
            />
        </template>
        <template v-if="hasActiveFilters" #emptyAction>
            <Button variant="outline" size="lg" @click="reset">Clear all filters</Button>
        </template>
    </DataTableKit>

    <CrudDialog
        :open="pendingDelete !== null"
        :title="`Delete ${kind.singular}?`"
        :description="kind.deleteNote"
        confirm-label="Delete"
        confirm-variant="destructive"
        :loading="deletePending"
        :confirm-disabled="writing"
        :error="deleteError"
        @update:open="(next) => !next && (pendingDelete = null)"
        @confirm="confirmDelete"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">
            {{ pendingDelete?.template_name }}
        </p>
    </CrudDialog>
</template>
