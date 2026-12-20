<script setup lang="ts">
/** Posts on the shared table kit. The URL owns the table state. */
import { computed, shallowRef } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import { Eye, Image as ImageIcon, Pencil, Plus, RotateCcw, Sparkles, Trash2 } from '@lucide/vue';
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
import { tableErrorFrom } from '@/lib/table';
import { postStatusOptions } from '@/Modules/Post/schemas/post';
import PostStatusTag from './components/PostStatusTag.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

type Post = Modules.Post.Application.DTOs.PostListData;

const {
    posts,
    filters,
    categoryOptions,
    canCreate,
    canView,
    canUpdate,
    canDelete,
    canRestore,
    canBulkDelete,
    canBulkRestore,
    errors = undefined,
} = defineProps<{
    posts: Modules.Post.Application.DTOs.PostCollectionData;
    filters: Modules.Post.Application.DTOs.PostFilterData;
    categoryOptions: Modules.Post.Application.DTOs.PostCategoryData[];
    canCreate: boolean;
    canView: boolean;
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
    canBulkDelete: boolean;
    canBulkRestore: boolean;
    errors?: Record<string, string>;
}>();

const MUTED = 'text-surface-600 dark:text-surface-300';

const columns: SimpleColumn<Post>[] = [
    {
        accessorKey: 'title',
        header: 'Post',
        hidable: false,
        sortKey: 'post_title',
        className: 'min-w-64',
    },
    { accessorKey: 'category', header: 'Category', sortable: false, hideBelow: 'md' },
    {
        accessorKey: 'status',
        header: 'Status',
        sortKey: 'post_status',
        className: 'whitespace-nowrap',
    },
    {
        accessorKey: 'published_at',
        header: 'Published',
        sortKey: 'published_at',
        align: 'right',
        hideBelow: 'lg',
        className: `whitespace-nowrap tabular-nums ${MUTED}`,
    },
    {
        accessorKey: 'scheduled_at',
        header: 'Scheduled',
        sortable: false,
        align: 'right',
        hideBelow: 'xl',
        className: `whitespace-nowrap tabular-nums ${MUTED}`,
    },
    {
        accessorKey: 'seo_score',
        header: 'SEO',
        sortKey: 'seo_score',
        align: 'right',
        width: 'w-20',
        className: `tabular-nums ${MUTED}`,
    },
    {
        accessorKey: 'author_name',
        header: 'Author',
        sortable: false,
        hideBelow: 'xl',
        className: `max-w-40 ${MUTED}`,
    },
];

const filterDefs = computed<CrudFilterDef[]>(() => [
    {
        key: 'status',
        label: 'Status',
        type: 'select',
        placeholder: 'Any status',
        options: postStatusOptions,
    },
    {
        key: 'category_uuid',
        label: 'Category',
        type: 'select',
        placeholder: 'Any category',
        options: categoryOptions.map((category) => ({
            value: category.uuid,
            label: category.name,
        })),
    },
    {
        key: 'trashed',
        label: 'Records',
        type: 'select',
        placeholder: 'Active only',
        options: [{ value: '1', label: 'Deleted only' }],
    },
    {
        key: 'created',
        label: 'Created (UTC)',
        type: 'date-range',
        fromKey: 'date_from',
        toKey: 'date_to',
        // The server applies the window to UTC days, so presets count those.
        timeZone: 'UTC',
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
    kitProps,
} = useCrudTable({
    endpoint: '/posts',
    defaults: {
        perPage: posts.meta.per_page,
        sort: { field: filters.sort_field, order: filters.sort_order === 1 ? 1 : -1 },
    },
});

const urlError = computed(() => tableErrorFrom(errors) ?? Object.values(errors ?? {})[0] ?? null);
const hasRowActions = computed(() => canView || canUpdate || canDelete || canRestore);

const pendingDelete = shallowRef<Post | null>(null);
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

const uuidsOf = (rows: Post[]): string[] => rows.map((row) => row.uuid);
const bulkDelete = (rows: Post[]): void =>
    write('post', '/posts/bulk-delete', { uuids: uuidsOf(rows) });
const bulkRestore = (rows: Post[]): void =>
    write('post', '/posts/bulk-restore', { uuids: uuidsOf(rows) });

const askDelete = (row: Post): void => {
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
    router.delete(`/posts/${target.uuid}`, {
        preserveScroll: true,
        ...writeFailureHandlers((message) => {
            deleteError.value = message;
        }, 'The post could not be deleted. Try again.'),
        onSuccess: () => {
            pendingDelete.value = null;
        },
        onFinish: () => {
            deletePending.value = false;
        },
    });
};

const actionsFor = (row: Post): DataTableRowAction[] => {
    const live = !row.is_deleted;

    return [
        ...(canView ? [{ label: 'Preview', icon: Eye, href: `/posts/${row.uuid}` }] : []),
        ...(canUpdate && live
            ? [{ label: 'Edit', icon: Pencil, href: `/posts/${row.uuid}/edit` }]
            : []),
        ...(canRestore && !live
            ? [
                  {
                      label: 'Restore',
                      icon: RotateCcw,
                      onSelect: () => write('patch', `/posts/${row.uuid}/restore`),
                  },
              ]
            : []),
        ...(canDelete && live
            ? [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: () => askDelete(row) }]
            : []),
    ];
};

const rowState = (row: Post): 'default' | 'deleted' => (row.is_deleted ? 'deleted' : 'default');
const selectionLabel = (row: Post): string => row.title;

const emptyDescription = computed(() => {
    if (hasActiveFilters.value) {
        return 'Try another search, remove a filter, or create a new post.';
    }

    return canCreate
        ? 'Create the first post to start building the public blog.'
        : 'No posts have been created yet.';
});
const actionsOf = useStableRowActions(() => posts.data, actionsFor);
</script>

<template>
    <Head title="Posts" />
    <PageHeader
        title="Posts"
        subtitle="Draft, schedule and publish blog content. Newest posts appear first by default."
    >
        <template v-if="canCreate" #actions>
            <Button as-child size="header">
                <Link href="/posts/create">
                    <Plus class="size-4" aria-hidden="true" />
                    New post
                </Link>
            </Button>
        </template>
    </PageHeader>

    <DataTableKit
        class="mt-4"
        v-bind="kitProps"
        :page="posts.meta.current_page"
        :per-page="posts.meta.per_page"
        :columns="columns"
        :data="posts.data"
        :total="posts.meta.total"
        :loading="pending"
        :busy="mutating || deletePending"
        :error="error"
        :retryable="error !== null"
        :action-error="actionError ?? urlError"
        @retry="retry"
        title="All posts"
        :description="
            filters.trashed
                ? 'Deleted posts only. Restore a post to return it to the active list.'
                : 'Every post that matches the current view.'
        "
        search-placeholder="Search posts…"
        :filter-count="activeFilterCount"
        :has-active-filters="hasActiveFilters"
        :export-formats="[]"
        :row-state="rowState"
        :selection-label="selectionLabel"
        :can-bulk-delete="canBulkDelete"
        :can-bulk-restore="canBulkRestore"
        delete-description="Selected posts are soft-deleted and can be restored later."
        :empty-title="hasActiveFilters ? 'No posts match your filters' : 'No posts yet'"
        :empty-description="emptyDescription"
        @bulk-delete="bulkDelete"
        @bulk-restore="bulkRestore"
    >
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
                        v-if="row.cover_image_url"
                        :src="row.cover_image_url"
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
                <div class="flex min-w-0 flex-col gap-1">
                    <span class="text-surface-900 dark:text-surface-0 truncate font-medium">
                        {{ row.title }}
                    </span>
                    <span class="flex items-center gap-2">
                        <span
                            class="text-surface-500 dark:text-surface-400 truncate font-mono text-xs"
                        >
                            {{ row.slug }}
                        </span>
                        <Tag v-if="row.is_ai_generated" class="shrink-0">
                            <Sparkles class="mr-1 size-2.5" aria-hidden="true" />
                            AI
                        </Tag>
                    </span>
                </div>
            </div>
        </template>
        <template #cell-category="{ row }">
            <span class="whitespace-nowrap" :class="MUTED">{{ row.category.name }}</span>
        </template>
        <template #cell-status="{ row }">
            <PostStatusTag :status="row.status" :deleted="row.is_deleted" />
        </template>
        <template #cell-published_at="{ row }">
            {{ formatDateTime(row.published_at) || '—' }}
        </template>
        <template #cell-scheduled_at="{ row }">
            {{ formatDateTime(row.scheduled_at) || '—' }}
        </template>
        <template #cell-seo_score="{ row }">{{ row.seo_score ?? '—' }}</template>
        <template #cell-author_name="{ row }">
            <span class="block truncate" :title="row.author_name ?? ''">
                {{ row.author_name ?? '—' }}
            </span>
        </template>
        <template v-if="hasRowActions" #rowActions="{ row }">
            <DataTableRowActions :label="`Actions for ${row.title}`" :actions="actionsOf(row)" />
        </template>
        <template v-if="hasActiveFilters" #emptyAction>
            <Button variant="outline" size="lg" @click="reset">Clear all filters</Button>
        </template>
    </DataTableKit>

    <CrudDialog
        :open="pendingDelete !== null"
        :title="`Delete ${pendingDelete?.title ?? 'post'}?`"
        description="The post is soft-deleted and can be restored later. Public blog reads stop immediately."
        confirm-label="Delete post"
        confirm-variant="destructive"
        :loading="deletePending"
        :error="deleteError"
        @update:open="(next) => !next && (pendingDelete = null)"
        @confirm="confirmDelete"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">{{ pendingDelete?.slug }}</p>
    </CrudDialog>
</template>
