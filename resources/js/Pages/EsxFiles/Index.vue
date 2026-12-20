<script setup lang="ts">
/** The list of ESX files. The URL owns the table state. */
import { computed, shallowRef } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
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
import AppLayout from '@/layouts/AppLayout.vue';
import { useStableRowActions } from '@/lib/row-actions';
import type { CrudFilterDef } from '@/lib/crud-filters';
import { useCrudTable } from '@/lib/crud-table';
import type { SimpleColumn } from '@/lib/data-table';
import { formatDateTime } from '@/lib/date';
import { formatBytes } from '@/lib/files';
import { interruptibleWriteHandlers } from '@/lib/inertia-errors';
import { tableDefaultsFrom, tableErrorFrom } from '@/lib/table';

defineOptions({ layout: AppLayout, inheritAttrs: false });

type EsxFile = Modules.EsxFiles.Data.EsxFileData;

const {
    files,
    filters,
    publicAdjusters = [],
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
    files: Modules.EsxFiles.Data.EsxFileCollectionData;
    filters: Modules.EsxFiles.Data.EsxFileFilterData;
    /** Sent only to those who may assign; it feeds the uploader and assignee filters. */
    publicAdjusters?: Shared.Application.DTOs.SelectOptionData[];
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

const BASE = '/esx-files';
const TITLE = 'ESX files';
const MUTED = 'text-surface-600 dark:text-surface-300';

const columns: SimpleColumn<EsxFile>[] = [
    { accessorKey: 'file_name', header: 'Name', hidable: false, className: 'min-w-56' },
    {
        accessorKey: 'file_size',
        header: 'Size',
        align: 'right',
        width: 'w-28',
        hideBelow: 'sm',
        className: `whitespace-nowrap tabular-nums ${MUTED}`,
    },
    {
        accessorKey: 'uploader',
        header: 'Uploaded by',
        sortable: false,
        hideBelow: 'md',
        className: MUTED,
    },
    { accessorKey: 'assignees', header: 'Shared with', sortable: false, hideBelow: 'lg' },
    {
        accessorKey: 'created_at',
        header: 'Uploaded',
        align: 'right',
        width: 'w-38',
        hideBelow: 'lg',
        className: `whitespace-nowrap tabular-nums ${MUTED}`,
    },
];

const adjusterOptions = computed(() =>
    publicAdjusters.map((adjuster) => ({ value: adjuster.value, label: adjuster.label })),
);

const filterDefs = computed<CrudFilterDef[]>(() => [
    ...(adjusterOptions.value.length > 0
        ? [
              {
                  key: 'uploaded_by',
                  label: 'Uploaded by',
                  type: 'select' as const,
                  placeholder: 'Any uploader',
                  searchable: true,
                  options: adjusterOptions.value,
              },
              {
                  key: 'public_adjuster',
                  label: 'Shared with',
                  type: 'select' as const,
                  placeholder: 'Any adjuster',
                  searchable: true,
                  options: adjusterOptions.value,
              },
          ]
        : []),
    {
        key: 'created',
        label: 'Uploaded',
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
    activeFilterCount,
    hasActiveFilters,
    setFilters,
    reset,
    exportUrl,
    kitProps,
} = useCrudTable({ endpoint: BASE, defaults: tableDefaultsFrom(filters) });

const subtitle = computed(() => {
    const matches = files.total === 1 ? 'file matches' : 'files match';
    const scope = filters.trashed ? 'Showing deleted files only.' : 'Deleted files are excluded.';

    return `${files.total} ${matches} the current view. ${scope}`;
});

/* This screen's own filter keys: a refused one must not pass off the previous rows. */
const FILTER_KEYS = ['uploaded_by', 'public_adjuster', 'date_from', 'date_to', 'trashed'] as const;
const filterError = computed(() => FILTER_KEYS.map((key) => errors?.[key]).find(Boolean) ?? null);

const pendingDelete = shallowRef<EsxFile | null>(null);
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

const bulk = (action: 'bulk-delete' | 'bulk-restore', rows: EsxFile[]): void =>
    write('post', `${BASE}/${action}`, { uuids: rows.map((row) => row.uuid) });

const askDelete = (row: EsxFile): void => {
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
    router.delete(`${BASE}/${target.uuid}`, {
        preserveScroll: true,
        ...interruptibleWriteHandlers((message) => {
            deleteError.value = message;
        }, 'The ESX file could not be deleted. Try again.'),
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
const download = (row: EsxFile): void => {
    window.location.assign(`${BASE}/${row.uuid}/download`);
};

const actionsFor = (row: EsxFile): DataTableRowAction[] => {
    const live = row.deleted_at === null;

    return [
        ...(canView ? [{ label: 'View', icon: Eye, href: `${BASE}/${row.uuid}` }] : []),
        ...(canView && live
            ? [{ label: 'Download', icon: Download, onSelect: () => download(row) }]
            : []),
        ...(canUpdate && live && row.can_manage
            ? [{ label: 'Edit', icon: Pencil, href: `${BASE}/${row.uuid}/edit` }]
            : []),
        ...(canRestore && !live && row.can_manage
            ? [
                  {
                      label: 'Restore',
                      icon: RotateCcw,
                      onSelect: () => write('patch', `${BASE}/${row.uuid}/restore`),
                  },
              ]
            : []),
        ...(canDelete && live && row.can_manage
            ? [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: () => askDelete(row) }]
            : []),
    ];
};

const rowState = (row: EsxFile): 'default' | 'deleted' =>
    row.deleted_at !== null ? 'deleted' : 'default';
const selectionLabel = (row: EsxFile): string => row.file_name;

const NAME_LINK =
    'text-surface-900 hover:text-aq-accent-text focus-visible:outline-aq-focus dark:text-surface-0 rounded-sm font-medium underline-offset-2 transition-colors duration-150 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none';
/* Stable per page of rows, so a dialog opening does not re-render every row menu. */
const actionsOf = useStableRowActions(() => files.data, actionsFor);

/* An adjuster is told only about their own file's recipients: null means "not yours to know". */
const sharedWith = (row: EsxFile): string | null =>
    row.assignees === null ? null : row.assignees.map((adjuster) => adjuster.label).join(', ');
</script>

<template>
    <Head :title="TITLE" />
    <PageHeader :title="TITLE" :subtitle="subtitle" />

    <DataTableKit
        class="mt-4"
        v-bind="kitProps"
        :columns="columns"
        :data="files.data"
        :total="files.total"
        :page="files.current_page"
        :per-page="files.per_page"
        :loading="pending"
        :busy="writing || deletePending"
        :action-error="writeError ?? error ?? tableErrorFrom(errors) ?? filterError"
        title="All ESX files"
        description="Xactimate estimates, stored privately. A download link expires after five minutes."
        search-placeholder="Search ESX files…"
        :filter-count="activeFilterCount"
        :has-active-filters="hasActiveFilters"
        :export-formats="canExport ? ['csv', 'xlsx', 'pdf'] : []"
        :export-href="canExport ? exportUrl : undefined"
        :row-state="rowState"
        :selection-label="selectionLabel"
        :can-bulk-delete="canBulkDelete"
        :can-bulk-restore="canBulkRestore"
        delete-description="Selected files you own are soft-deleted and can be restored later."
        :empty-title="hasActiveFilters ? 'No ESX files match your filters' : 'No ESX files yet'"
        :empty-description="
            hasActiveFilters
                ? 'Try another search or remove a filter.'
                : 'Upload the first ESX file.'
        "
        @bulk-delete="bulk('bulk-delete', $event)"
        @bulk-restore="bulk('bulk-restore', $event)"
    >
        <template v-if="canCreate" #actions>
            <Button as-child class="h-9">
                <Link :href="`${BASE}/create`">
                    <Plus class="size-4" aria-hidden="true" />
                    Upload ESX file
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
        <template #cell-file_name="{ row }">
            <span class="flex min-w-0 flex-col items-start gap-1">
                <Link v-if="canView" :href="`${BASE}/${row.uuid}`" :class="NAME_LINK">
                    {{ row.file_name }}
                </Link>
                <span v-else class="text-surface-900 dark:text-surface-0 font-medium">
                    {{ row.file_name }}
                </span>
                <Tag v-if="row.deleted_at !== null" variant="destructive">Deleted</Tag>
            </span>
        </template>
        <template #cell-file_size="{ row }">{{ formatBytes(row.file_size) }}</template>
        <template #cell-uploader="{ row }">
            <template v-if="row.uploader">{{ row.uploader.label }}</template>
            <NotSet v-else />
        </template>
        <template #cell-assignees="{ row }">
            <span v-if="row.assignees === null" :class="MUTED">Not shown</span>
            <span v-else-if="row.assignees.length === 0" :class="MUTED">Not shared</span>
            <span v-else class="text-sm">{{ sharedWith(row) }}</span>
        </template>
        <template #cell-created_at="{ row }">
            <template v-if="formatDateTime(row.created_at)">
                {{ formatDateTime(row.created_at) }}
            </template>
            <NotSet v-else />
        </template>
        <template #rowActions="{ row }">
            <DataTableRowActions
                :label="`Actions for ${row.file_name}`"
                :actions="actionsOf(row)"
            />
        </template>
        <template v-if="hasActiveFilters" #emptyAction>
            <Button variant="outline" size="lg" @click="reset">Clear all filters</Button>
        </template>
    </DataTableKit>

    <CrudDialog
        :open="pendingDelete !== null"
        title="Delete ESX file?"
        description="The file is soft-deleted, and its estimate is kept so it can be restored whole later."
        confirm-label="Delete"
        confirm-variant="destructive"
        :loading="deletePending"
        :confirm-disabled="writing"
        :error="deleteError"
        @update:open="(next) => !next && (pendingDelete = null)"
        @confirm="confirmDelete"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">
            {{ pendingDelete?.file_name }}
        </p>
    </CrudDialog>
</template>
