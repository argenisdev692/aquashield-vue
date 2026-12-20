<script setup lang="ts">
/** The price list on the shared table kit. The URL owns the table state. */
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
import Price from '@/Modules/Products/components/Price.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

type Product = Modules.Products.Data.ProductData;

const {
    products,
    filters,
    categories,
    canCreate,
    canView,
    canUpdate,
    canDelete,
    canRestore,
    canBulkDelete,
    canBulkRestore,
    errors = undefined,
} = defineProps<{
    products: Modules.Products.Data.ProductCollectionData;
    filters: Modules.Products.Data.ProductFilterData;
    categories: Shared.Application.DTOs.SelectOptionData[];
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

/* Names wrap instead of truncating: price list entries differ at the end. */
const columns: SimpleColumn<Product>[] = [
    {
        accessorKey: 'product_name',
        header: 'Product',
        hidable: false,
        className: 'min-w-56 break-words',
    },
    { accessorKey: 'category_name', header: 'Category', sortKey: 'category', className: MUTED },
    {
        accessorKey: 'price',
        header: 'Price',
        align: 'right',
        className: 'whitespace-nowrap tabular-nums',
    },
    { accessorKey: 'unit', header: 'Unit', className: MUTED },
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
        key: 'category',
        label: 'Category',
        type: 'select',
        placeholder: 'All categories',
        options: categories.map((category) => ({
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
    useCrudTable({ endpoint: '/products', defaults: tableDefaultsFrom(filters) });

const subtitle = computed(() => {
    const matches = products.total === 1 ? 'product matches' : 'products match';
    const scope = filters.trashed
        ? 'Showing deleted products only.'
        : 'Deleted products are excluded.';

    return `${products.total} ${matches} the current view. ${scope}`;
});

const pendingDelete = shallowRef<Product | null>(null);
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

const bulk = (action: 'bulk-delete' | 'bulk-restore', rows: Product[]): void =>
    write('post', `/products/${action}`, { uuids: rows.map((row) => row.uuid) });

const askDelete = (row: Product): void => {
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
    router.delete(`/products/${target.uuid}`, {
        preserveScroll: true,
        ...interruptibleWriteHandlers((message) => {
            deleteError.value = message;
        }, 'The product could not be deleted. Try again.'),
        onSuccess: () => {
            pendingDelete.value = null;
        },
        onFinish: () => {
            deletePending.value = false;
        },
    });
};

const actionsFor = (row: Product): DataTableRowAction[] => {
    const live = row.deleted_at === null;

    return [
        ...(canView ? [{ label: 'View', icon: Eye, href: `/products/${row.uuid}` }] : []),
        ...(canUpdate && live
            ? [{ label: 'Edit', icon: Pencil, href: `/products/${row.uuid}/edit` }]
            : []),
        ...(canRestore && !live
            ? [
                  {
                      label: 'Restore',
                      icon: RotateCcw,
                      onSelect: () => write('patch', `/products/${row.uuid}/restore`),
                  },
              ]
            : []),
        ...(canDelete && live
            ? [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: () => askDelete(row) }]
            : []),
    ];
};

/* Stable per page of rows, so a dialog opening does not re-render every row menu. */
const rowActions = computed(() => new Map(products.data.map((row) => [row.uuid, actionsFor(row)])));

const rowState = (row: Product): 'default' | 'deleted' =>
    row.deleted_at !== null ? 'deleted' : 'default';
const selectionLabel = (row: Product): string => row.product_name;

const NAME_LINK =
    'text-surface-900 hover:text-aq-accent-text focus-visible:outline-aq-focus dark:text-surface-0 rounded-sm font-medium underline-offset-2 transition-colors duration-150 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none';
const actionsOf = useStableRowActions(() => products.data, actionsFor);
</script>

<template>
    <Head title="Products" />
    <PageHeader title="Products" :subtitle="subtitle" />

    <DataTableKit
        class="mt-4"
        v-bind="kitProps"
        :columns="columns"
        :data="products.data"
        :total="products.total"
        :page="products.current_page"
        :per-page="products.per_page"
        :loading="pending"
        :busy="writing || deletePending"
        :action-error="
            writeError ??
            error ??
            tableErrorFrom(errors) ??
            errors?.category ??
            errors?.trashed ??
            null
        "
        title="All products"
        description="Price list used on estimates."
        search-placeholder="Search products…"
        :filter-count="activeFilterCount"
        :has-active-filters="hasActiveFilters"
        :export-formats="[]"
        :row-state="rowState"
        :selection-label="selectionLabel"
        :can-bulk-delete="canBulkDelete"
        :can-bulk-restore="canBulkRestore"
        delete-description="Selected products are soft-deleted and can be restored later."
        :empty-title="hasActiveFilters ? 'No products match your filters' : 'No products yet'"
        :empty-description="
            hasActiveFilters
                ? 'Try another search or remove a filter.'
                : 'Create the first product.'
        "
        @bulk-delete="bulk('bulk-delete', $event)"
        @bulk-restore="bulk('bulk-restore', $event)"
    >
        <template v-if="canCreate" #actions>
            <Button as-child class="h-9">
                <Link href="/products/create">
                    <Plus class="size-4" aria-hidden="true" />
                    Add product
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
        <template #cell-product_name="{ row }">
            <span class="flex flex-col items-start gap-1">
                <Link v-if="canView" :href="`/products/${row.uuid}`" :class="NAME_LINK">
                    {{ row.product_name }}
                </Link>
                <span v-else class="text-surface-900 dark:text-surface-0 font-medium">
                    {{ row.product_name }}
                </span>
                <Tag v-if="row.deleted_at !== null" variant="destructive">Deleted</Tag>
            </span>
        </template>
        <template #cell-price="{ row }"><Price :value="row.price" /></template>
        <template #cell-unit="{ row }">
            <template v-if="row.unit">{{ row.unit }}</template>
            <NotSet v-else />
        </template>
        <template #cell-created_at="{ row }">
            <template v-if="formatDateTime(row.created_at)">
                {{ formatDateTime(row.created_at) }}
            </template>
            <NotSet v-else />
        </template>
        <template #rowActions="{ row }">
            <DataTableRowActions
                :label="`Actions for ${row.product_name}`"
                :actions="actionsOf(row)"
            />
        </template>
        <template v-if="hasActiveFilters" #emptyAction>
            <Button variant="outline" size="lg" @click="reset">Clear all filters</Button>
        </template>
    </DataTableKit>

    <CrudDialog
        :open="pendingDelete !== null"
        title="Delete product?"
        description="The product is soft-deleted and can be restored later."
        confirm-label="Delete"
        confirm-variant="destructive"
        :loading="deletePending"
        :confirm-disabled="writing"
        :error="deleteError"
        @update:open="(next) => !next && (pendingDelete = null)"
        @confirm="confirmDelete"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">
            {{ pendingDelete?.product_name }}
        </p>
    </CrudDialog>
</template>
