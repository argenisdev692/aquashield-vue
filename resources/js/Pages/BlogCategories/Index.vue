<script setup lang="ts">
/** Blog categories on the shared table kit. The URL owns the table state. */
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
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Tag } from '@/Components/ui/tag';
import { useStableRowActions } from '@/lib/row-actions';
import type { CrudFilterDef } from '@/lib/crud-filters';
import { useCrudTable } from '@/lib/crud-table';
import type { SimpleColumn } from '@/lib/data-table';
import { formatDateTime } from '@/lib/date';
import { writeFailureHandlers } from '@/lib/inertia-errors';
import { tableDefaultsFrom, tableErrorFrom } from '@/lib/table';

defineOptions({ layout: AppLayout, inheritAttrs: false });

type BlogCategory = Modules.Blog.Data.BlogCategoryData;

const {
    categories,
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
    categories: Modules.Blog.Data.BlogCategoryCollectionData;
    filters: Modules.Blog.Data.BlogCategoryFilterData;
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

const columns: SimpleColumn<BlogCategory>[] = [
    { accessorKey: 'blog_category_name', header: 'Name', hidable: false, className: 'min-w-48' },
    {
        accessorKey: 'blog_category_slug',
        header: 'Slug',
        className: 'max-w-56 text-surface-600 dark:text-surface-300',
        hideBelow: 'sm',
    },
    { accessorKey: 'status', header: 'Status', className: 'whitespace-nowrap' },
    {
        /* Counted by the list query; the server allowlist does not sort by it. */
        accessorKey: 'posts_count',
        header: 'Posts',
        sortable: false,
        align: 'right',
        width: 'w-20',
        className: 'tabular-nums text-surface-600 dark:text-surface-300',
    },
    {
        accessorKey: 'blog_category_description',
        header: 'Description',
        sortable: false,
        className: 'max-w-72 text-surface-600 dark:text-surface-300',
        hideBelow: 'lg',
    },
    {
        accessorKey: 'created_by',
        header: 'Created by',
        sortable: false,
        className: 'max-w-40 text-surface-600 dark:text-surface-300',
        hideBelow: 'xl',
    },
    {
        /* The default sort lives here, so it stays visible at every width. */
        accessorKey: 'created_at',
        header: 'Created',
        align: 'right',
        width: 'w-38',
        className: 'whitespace-nowrap tabular-nums text-surface-600 dark:text-surface-300',
    },
];

const filterDefs: CrudFilterDef[] = [
    {
        key: 'status',
        label: 'Status',
        type: 'select',
        placeholder: 'Any status',
        options: [
            { value: 'active', label: 'Active' },
            { value: 'suspended', label: 'Suspended' },
        ],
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
    activeFilterCount,
    hasActiveFilters,
    setFilters,
    reset,
    exportUrl,
    kitProps,
} = useCrudTable({ endpoint: '/blog-categories', defaults: tableDefaultsFrom(filters) });

const subtitle = computed(() => {
    const matches = categories.total === 1 ? 'category matches' : 'categories match';
    const scope = filters.trashed
        ? 'Showing deleted records only.'
        : 'Deleted records are excluded.';

    return `${categories.total} ${matches} the current view. ${scope}`;
});

const pendingDelete = shallowRef<BlogCategory | null>(null);
const deletePending = shallowRef(false);
const deleteError = shallowRef<string | null>(null);
/* One row or bulk write at a time; the rows stay on screen while it runs. */
const mutating = shallowRef(false);
const actionError = shallowRef<string | null>(null);

const write = (method: 'post' | 'patch', url: string, data: { uuids?: string[] } = {}): void => {
    if (mutating.value) {
        return;
    }

    mutating.value = true;
    actionError.value = null;
    router[method](url, data, {
        preserveScroll: true,
        ...writeFailureHandlers((message) => {
            actionError.value = message;
        }),
        onFinish: () => {
            mutating.value = false;
        },
    });
};

const uuidsOf = (rows: BlogCategory[]): string[] => rows.map((row) => row.uuid);

const bulkDelete = (rows: BlogCategory[]): void =>
    write('post', '/blog-categories/bulk-delete', { uuids: uuidsOf(rows) });

const bulkRestore = (rows: BlogCategory[]): void =>
    write('post', '/blog-categories/bulk-restore', { uuids: uuidsOf(rows) });

const askDelete = (row: BlogCategory): void => {
    actionError.value = null;
    deleteError.value = null;
    pendingDelete.value = row;
};

const confirmDelete = (): void => {
    const target = pendingDelete.value;

    if (target === null || deletePending.value) {
        return;
    }

    deletePending.value = true;
    deleteError.value = null;
    router.delete(`/blog-categories/${target.uuid}`, {
        preserveScroll: true,
        ...writeFailureHandlers((message) => {
            deleteError.value = message;
        }, 'The category could not be deleted. Try again.'),
        onSuccess: () => {
            pendingDelete.value = null;
        },
        onFinish: () => {
            deletePending.value = false;
        },
    });
};

const actionsFor = (row: BlogCategory): DataTableRowAction[] => {
    const live = row.deleted_at === null;

    return [
        ...(canView ? [{ label: 'View', icon: Eye, href: `/blog-categories/${row.uuid}` }] : []),
        ...(canUpdate && live
            ? [{ label: 'Edit', icon: Pencil, href: `/blog-categories/${row.uuid}/edit` }]
            : []),
        ...(canRestore && !live
            ? [
                  {
                      label: 'Restore',
                      icon: RotateCcw,
                      onSelect: () => write('patch', `/blog-categories/${row.uuid}/restore`),
                  },
              ]
            : []),
        ...(canDelete && live
            ? [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: () => askDelete(row) }]
            : []),
    ];
};

const rowState = (row: BlogCategory): 'default' | 'deleted' =>
    row.deleted_at !== null ? 'deleted' : 'default';
const selectionLabel = (row: BlogCategory): string => row.blog_category_name;
const actionsOf = useStableRowActions(() => categories.data, actionsFor);
</script>

<template>
    <Head title="Blog categories" />
    <PageHeader title="Blog categories" :subtitle="subtitle" />

    <DataTableKit
        class="mt-4"
        v-bind="kitProps"
        :columns="columns"
        :data="categories.data"
        :total="categories.total"
        :page="categories.current_page"
        :per-page="categories.per_page"
        :loading="pending"
        :busy="mutating || deletePending"
        :action-error="actionError ?? error ?? tableErrorFrom(errors)"
        title="All blog categories"
        description="Organize public blog content and control which categories are visible."
        search-placeholder="Search categories…"
        :filter-count="activeFilterCount"
        :has-active-filters="hasActiveFilters"
        :export-formats="canExport ? ['csv', 'xlsx'] : []"
        :export-href="canExport ? exportUrl : undefined"
        :row-state="rowState"
        :selection-label="selectionLabel"
        :can-bulk-delete="canBulkDelete"
        :can-bulk-restore="canBulkRestore"
        delete-description="Selected categories are soft-deleted and can be restored later."
        :empty-title="
            hasActiveFilters ? 'No blog categories match your filters' : 'No blog categories yet'
        "
        :empty-description="
            hasActiveFilters
                ? 'Try another search, remove a filter, or create the first category.'
                : 'Create the first category to organize public blog content.'
        "
        @bulk-delete="bulkDelete"
        @bulk-restore="bulkRestore"
    >
        <template #actions>
            <Button v-if="canCreate" as-child class="h-9">
                <Link href="/blog-categories/create">
                    <Plus class="size-4" aria-hidden="true" />
                    Add category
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
        <template #cell-blog_category_name="{ row }">
            <span class="flex min-w-0 items-center gap-3">
                <img
                    v-if="row.image_url"
                    :src="row.image_url"
                    alt=""
                    class="size-10 shrink-0 rounded-md object-cover"
                />
                <span class="flex min-w-0 flex-col">
                    <span class="text-surface-900 dark:text-surface-0 truncate font-medium">
                        {{ row.blog_category_name }}
                    </span>
                    <Tag v-if="row.deleted_at !== null" variant="destructive">Deleted</Tag>
                </span>
            </span>
        </template>
        <template #cell-blog_category_slug="{ row }">
            <span class="block truncate font-mono text-xs" :title="row.blog_category_slug">
                {{ row.blog_category_slug }}
            </span>
        </template>
        <template #cell-status="{ row }">
            <Tag :variant="row.status === 'active' ? 'success' : 'warning'">
                {{ row.status === 'active' ? 'Active' : 'Suspended' }}
            </Tag>
        </template>
        <template #cell-posts_count="{ row }">{{ row.posts_count }}</template>
        <template #cell-blog_category_description="{ row }">
            <span class="block truncate" :title="row.blog_category_description ?? ''">
                {{ row.blog_category_description ?? '—' }}
            </span>
        </template>
        <template #cell-created_by="{ row }">{{ row.created_by ?? '—' }}</template>
        <template #cell-created_at="{ row }">{{ formatDateTime(row.created_at) || '—' }}</template>
        <template #rowActions="{ row }">
            <DataTableRowActions
                :label="`Actions for ${row.blog_category_name}`"
                :actions="actionsOf(row)"
            />
        </template>
        <template v-if="hasActiveFilters" #emptyAction>
            <Button variant="outline" size="lg" @click="reset">Clear all filters</Button>
        </template>
    </DataTableKit>

    <CrudDialog
        :open="pendingDelete !== null"
        :title="`Delete ${pendingDelete?.blog_category_name ?? 'category'}?`"
        description="The category is soft-deleted and can be restored later. Public blog reads stop immediately."
        confirm-label="Delete category"
        confirm-variant="destructive"
        :loading="deletePending"
        :error="deleteError"
        @update:open="(next) => !next && (pendingDelete = null)"
        @confirm="confirmDelete"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">
            {{ pendingDelete?.blog_category_slug }}
        </p>
    </CrudDialog>
</template>
