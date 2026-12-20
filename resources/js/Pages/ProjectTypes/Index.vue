<script setup lang="ts">
/** The project type catalogue on the shared table kit. The URL owns the table state. */
import { computed, shallowRef } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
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
import { useStableRowActions } from '@/lib/row-actions';
import type { CrudFilterDef } from '@/lib/crud-filters';
import { useCrudTable } from '@/lib/crud-table';
import type { SimpleColumn } from '@/lib/data-table';
import { formatDateTime } from '@/lib/date';
import { interruptibleWriteHandlers } from '@/lib/inertia-errors';
import { tableDefaultsFrom, tableErrorFrom } from '@/lib/table';

defineOptions({ layout: AppLayout, inheritAttrs: false });

type ProjectType = Modules.Portfolios.Data.ProjectTypeData;

const {
    projectTypes,
    filters,
    serviceCategories,
    canCreate,
    canView,
    canUpdate,
    canDelete,
    canRestore,
    canBulkDelete,
    canBulkRestore,
    errors = undefined,
} = defineProps<{
    projectTypes: Modules.Portfolios.Data.ProjectTypeCollectionData;
    filters: Modules.Portfolios.Data.ProjectTypeFilterData;
    serviceCategories: Shared.Application.DTOs.SelectOptionData[];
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

const MUTED = 'text-surface-600 dark:text-surface-300';

const columns: SimpleColumn<ProjectType>[] = [
    { accessorKey: 'title', header: 'Title', hidable: false, className: 'min-w-56 break-words' },
    {
        accessorKey: 'service_category_name',
        header: 'Service category',
        sortKey: 'service_category',
        className: MUTED,
    },
    {
        accessorKey: 'description',
        header: 'Description',
        hideBelow: 'lg',
        sortable: false,
        className: `max-w-sm truncate ${MUTED}`,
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
        key: 'service_category',
        label: 'Service category',
        type: 'select',
        placeholder: 'All service categories',
        options: serviceCategories.map((category) => ({
            value: String(category.value),
            label: category.label,
        })),
    },
    {
        key: 'trashed',
        label: 'Records',
        type: 'select',
        placeholder: 'Active only',
        options: [{ value: '1', label: 'Deleted only' }],
    },
]);

const { state, pending, error, activeFilterCount, hasActiveFilters, setFilters, reset, kitProps } =
    useCrudTable({ endpoint: '/project-types', defaults: tableDefaultsFrom(filters) });

const subtitle = computed(() => {
    const matches = projectTypes.total === 1 ? 'project type matches' : 'project types match';
    const scope = filters.trashed
        ? 'Showing deleted project types only.'
        : 'Deleted project types are excluded.';

    return `${projectTypes.total} ${matches} the current view. ${scope}`;
});

const pendingDelete = shallowRef<ProjectType | null>(null);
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

const bulk = (action: 'bulk-delete' | 'bulk-restore', rows: ProjectType[]): void =>
    write('post', `/project-types/${action}`, { uuids: rows.map((row) => row.uuid) });

const askDelete = (row: ProjectType): void => {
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
    router.delete(`/project-types/${target.uuid}`, {
        preserveScroll: true,
        ...interruptibleWriteHandlers((message) => {
            deleteError.value = message;
        }, 'The project type could not be deleted. Try again.'),
        onSuccess: () => {
            pendingDelete.value = null;
        },
        onFinish: () => {
            deletePending.value = false;
        },
    });
};

const actionsFor = (row: ProjectType): DataTableRowAction[] => {
    const live = row.deleted_at === null;

    return [
        ...(canView ? [{ label: 'View', icon: Eye, href: `/project-types/${row.uuid}` }] : []),
        ...(canUpdate && live
            ? [{ label: 'Edit', icon: Pencil, href: `/project-types/${row.uuid}/edit` }]
            : []),
        ...(canRestore && !live
            ? [
                  {
                      label: 'Restore',
                      icon: RotateCcw,
                      onSelect: () => write('patch', `/project-types/${row.uuid}/restore`),
                  },
              ]
            : []),
        ...(canDelete && live
            ? [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: () => askDelete(row) }]
            : []),
    ];
};

const rowState = (row: ProjectType): 'default' | 'deleted' =>
    row.deleted_at !== null ? 'deleted' : 'default';
const selectionLabel = (row: ProjectType): string => row.title;

const NAME_LINK =
    'text-surface-900 hover:text-aq-accent-text focus-visible:outline-aq-focus dark:text-surface-0 rounded-sm font-medium underline-offset-2 transition-colors duration-150 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none';
/* Stable per page of rows, so a dialog opening does not re-render every row menu. */
const actionsOf = useStableRowActions(() => projectTypes.data, actionsFor);
</script>

<template>
    <Head title="Project types" />
    <PageHeader title="Project types" :subtitle="subtitle" />

    <DataTableKit
        class="mt-4"
        v-bind="kitProps"
        :columns="columns"
        :data="projectTypes.data"
        :total="projectTypes.total"
        :page="projectTypes.current_page"
        :per-page="projectTypes.per_page"
        :loading="pending"
        :busy="writing || deletePending"
        :action-error="
            writeError ??
            error ??
            tableErrorFrom(errors) ??
            errors?.service_category ??
            errors?.trashed ??
            null
        "
        title="All project types"
        description="The kinds of job a portfolio can showcase, grouped by service category."
        search-placeholder="Search project types…"
        :filter-count="activeFilterCount"
        :has-active-filters="hasActiveFilters"
        :export-formats="[]"
        :row-state="rowState"
        :selection-label="selectionLabel"
        :can-bulk-delete="canBulkDelete"
        :can-bulk-restore="canBulkRestore"
        delete-description="Selected project types are soft-deleted and can be restored later. A type with active portfolios is kept."
        :empty-title="
            hasActiveFilters ? 'No project types match your filters' : 'No project types yet'
        "
        :empty-description="
            hasActiveFilters
                ? 'Try another search or remove a filter.'
                : 'Create the first project type.'
        "
        @bulk-delete="bulk('bulk-delete', $event)"
        @bulk-restore="bulk('bulk-restore', $event)"
    >
        <template v-if="canCreate" #actions>
            <Button as-child class="h-9">
                <Link href="/project-types/create">
                    <Plus class="size-4" aria-hidden="true" />
                    Add project type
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
        <template #cell-title="{ row }">
            <span class="flex flex-col items-start gap-1">
                <Link v-if="canView" :href="`/project-types/${row.uuid}`" :class="NAME_LINK">
                    {{ row.title }}
                </Link>
                <span v-else class="text-surface-900 dark:text-surface-0 font-medium">
                    {{ row.title }}
                </span>
                <Tag v-if="row.deleted_at !== null" variant="destructive">Deleted</Tag>
            </span>
        </template>
        <template #cell-description="{ row }">
            <template v-if="row.description">{{ row.description }}</template>
            <NotSet v-else />
        </template>
        <template #cell-created_at="{ row }">
            <template v-if="formatDateTime(row.created_at)">
                {{ formatDateTime(row.created_at) }}
            </template>
            <NotSet v-else />
        </template>
        <template #rowActions="{ row }">
            <DataTableRowActions :label="`Actions for ${row.title}`" :actions="actionsOf(row)" />
        </template>
        <template v-if="hasActiveFilters" #emptyAction>
            <Button variant="outline" size="lg" @click="reset">Clear all filters</Button>
        </template>
    </DataTableKit>

    <CrudDialog
        :open="pendingDelete !== null"
        title="Delete project type?"
        description="The project type is soft-deleted and can be restored later. It is kept while active portfolios use it."
        confirm-label="Delete"
        confirm-variant="destructive"
        :loading="deletePending"
        :confirm-disabled="writing"
        :error="deleteError"
        @update:open="(next) => !next && (pendingDelete = null)"
        @confirm="confirmDelete"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">{{ pendingDelete?.title }}</p>
    </CrudDialog>
</template>
