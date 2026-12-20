<script setup lang="ts">
/** The portfolios on the shared table kit. The URL owns the table state. */
import { computed, shallowRef } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import { Eye, Image as ImageIcon, Pencil, Plus, RotateCcw, Trash2 } from '@lucide/vue';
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

type Portfolio = Modules.Portfolios.Data.PortfolioData;

const {
    portfolios,
    filters,
    projectTypes,
    statuses,
    canCreate,
    canView,
    canUpdate,
    canDelete,
    canRestore,
    canBulkDelete,
    canBulkRestore,
    errors = undefined,
} = defineProps<{
    portfolios: Modules.Portfolios.Data.PortfolioCollectionData;
    filters: Modules.Portfolios.Data.PortfolioFilterData;
    projectTypes: Shared.Application.DTOs.SelectOptionData[];
    statuses: Shared.Application.DTOs.SelectOptionData[];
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

const columns: SimpleColumn<Portfolio>[] = [
    { accessorKey: 'title', header: 'Portfolio', hidable: false, className: 'min-w-64' },
    {
        accessorKey: 'project_type_title',
        header: 'Project type',
        sortable: false,
        hideBelow: 'md',
        className: MUTED,
    },
    { accessorKey: 'status', header: 'Status', width: 'w-28' },
    {
        accessorKey: 'images_count',
        header: 'Images',
        sortable: false,
        align: 'right',
        width: 'w-24',
        hideBelow: 'sm',
        className: 'tabular-nums',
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
        key: 'status',
        label: 'Status',
        type: 'select',
        placeholder: 'Any status',
        options: statuses.map((status) => ({ value: String(status.value), label: status.label })),
    },
    {
        key: 'project_type',
        label: 'Project type',
        type: 'select',
        placeholder: 'All project types',
        searchable: true,
        options: projectTypes.map((type) => ({ value: String(type.value), label: type.label })),
    },
    {
        key: 'created',
        label: 'Created',
        type: 'date-range',
        fromKey: 'created_from',
        toKey: 'created_to',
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
    useCrudTable({ endpoint: '/portfolios', defaults: tableDefaultsFrom(filters) });

const subtitle = computed(() => {
    const matches = portfolios.total === 1 ? 'portfolio matches' : 'portfolios match';
    const scope = filters.trashed
        ? 'Showing deleted portfolios only.'
        : 'Deleted portfolios are excluded.';

    return `${portfolios.total} ${matches} the current view. ${scope}`;
});

const pendingDelete = shallowRef<Portfolio | null>(null);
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

const bulk = (action: 'bulk-delete' | 'bulk-restore', rows: Portfolio[]): void =>
    write('post', `/portfolios/${action}`, { uuids: rows.map((row) => row.uuid) });

const askDelete = (row: Portfolio): void => {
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
    router.delete(`/portfolios/${target.uuid}`, {
        preserveScroll: true,
        ...interruptibleWriteHandlers((message) => {
            deleteError.value = message;
        }, 'The portfolio could not be deleted. Try again.'),
        onSuccess: () => {
            pendingDelete.value = null;
        },
        onFinish: () => {
            deletePending.value = false;
        },
    });
};

const actionsFor = (row: Portfolio): DataTableRowAction[] => {
    const live = row.deleted_at === null;

    return [
        ...(canView ? [{ label: 'View', icon: Eye, href: `/portfolios/${row.uuid}` }] : []),
        ...(canUpdate && live
            ? [{ label: 'Edit', icon: Pencil, href: `/portfolios/${row.uuid}/edit` }]
            : []),
        ...(canRestore && !live
            ? [
                  {
                      label: 'Restore',
                      icon: RotateCcw,
                      onSelect: () => write('patch', `/portfolios/${row.uuid}/restore`),
                  },
              ]
            : []),
        ...(canDelete && live
            ? [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: () => askDelete(row) }]
            : []),
    ];
};

const rowState = (row: Portfolio): 'default' | 'deleted' =>
    row.deleted_at !== null ? 'deleted' : 'default';
const selectionLabel = (row: Portfolio): string => row.title;

const NAME_LINK =
    'text-surface-900 hover:text-aq-accent-text focus-visible:outline-aq-focus dark:text-surface-0 rounded-sm font-medium underline-offset-2 transition-colors duration-150 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none';
/* Stable per page of rows, so a dialog opening does not re-render every row menu. */
const actionsOf = useStableRowActions(() => portfolios.data, actionsFor);
</script>

<template>
    <Head title="Portfolios" />
    <PageHeader title="Portfolios" :subtitle="subtitle" />

    <DataTableKit
        class="mt-4"
        v-bind="kitProps"
        :columns="columns"
        :data="portfolios.data"
        :total="portfolios.total"
        :page="portfolios.current_page"
        :per-page="portfolios.per_page"
        :loading="pending"
        :busy="writing || deletePending"
        :action-error="
            writeError ??
            error ??
            tableErrorFrom(errors) ??
            errors?.status ??
            errors?.project_type ??
            errors?.created_from ??
            errors?.created_to ??
            errors?.trashed ??
            null
        "
        title="All portfolios"
        description="Finished jobs shown to the public, each with an ordered gallery."
        search-placeholder="Search portfolios…"
        :filter-count="activeFilterCount"
        :has-active-filters="hasActiveFilters"
        :export-formats="[]"
        :row-state="rowState"
        :selection-label="selectionLabel"
        :can-bulk-delete="canBulkDelete"
        :can-bulk-restore="canBulkRestore"
        delete-description="Selected portfolios are soft-deleted with their images and can be restored later."
        :empty-title="hasActiveFilters ? 'No portfolios match your filters' : 'No portfolios yet'"
        :empty-description="
            hasActiveFilters
                ? 'Try another search or remove a filter.'
                : 'Create the first portfolio.'
        "
        @bulk-delete="bulk('bulk-delete', $event)"
        @bulk-restore="bulk('bulk-restore', $event)"
    >
        <template v-if="canCreate" #actions>
            <Button as-child class="h-9">
                <Link href="/portfolios/create">
                    <Plus class="size-4" aria-hidden="true" />
                    Add portfolio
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
            <div class="flex min-w-0 items-center gap-3">
                <div
                    class="border-aq-shell-line bg-surface-100 dark:bg-surface-800 flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border"
                >
                    <img
                        v-if="row.cover_url"
                        :src="row.cover_url"
                        alt=""
                        width="48"
                        height="48"
                        loading="lazy"
                        decoding="async"
                        class="size-full object-cover"
                    />
                    <ImageIcon
                        v-else
                        class="text-surface-400 dark:text-surface-500 size-5"
                        aria-hidden="true"
                    />
                </div>
                <span class="flex min-w-0 flex-col items-start gap-1">
                    <Link v-if="canView" :href="`/portfolios/${row.uuid}`" :class="NAME_LINK">
                        {{ row.title }}
                    </Link>
                    <span v-else class="text-surface-900 dark:text-surface-0 font-medium">
                        {{ row.title }}
                    </span>
                    <Tag v-if="row.deleted_at !== null" variant="destructive">Deleted</Tag>
                </span>
            </div>
        </template>
        <template #cell-project_type_title="{ row }">
            <template v-if="row.project_type_title">{{ row.project_type_title }}</template>
            <NotSet v-else />
        </template>
        <template #cell-status="{ row }">
            <Tag :variant="row.status === 'active' ? 'success' : 'outline'">{{ row.status }}</Tag>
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
        title="Delete portfolio?"
        description="The portfolio is soft-deleted with its images and can be restored later."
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
