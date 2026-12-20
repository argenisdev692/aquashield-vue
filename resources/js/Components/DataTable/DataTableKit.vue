<script lang="ts">
export type ExportFormat = 'csv' | 'xlsx' | 'pdf';
export type { SimpleColumn } from '@/lib/data-table';
</script>

<script setup lang="ts" generic="TData extends RowData">
/**
 * Composed server-first table on TanStack Table v9 (engine: `lib/data-table.ts`).
 *
 * The page owns the query: it passes one already-processed page as `rows` and
 * listens for page, search, sort and filter changes. Nothing is ever sorted,
 * filtered or paginated in memory.
 *
 * The table is the only horizontal scroller: the card clips its radius and a
 * focusable region owns `overflow-x-auto` (WCAG 2.1.1).
 *
 * Slots: `filters`, `views`, `actions`, `bulkActions`, `rowActions`, `empty`,
 * `emptyAction` and `cell-{columnId}`.
 */
import { computed, shallowRef, useId, useSlots, watch, useTemplateRef } from 'vue';
import {
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ChevronsUpDown,
    ChevronUp,
    RefreshCw,
    Trash2,
} from '@lucide/vue';
import { cn } from '@/lib/utils';
import {
    columnId,
    useServerTable,
    type ColumnAlign,
    type RowData,
    type ServerTableSort,
    type SimpleColumn,
} from '@/lib/data-table';
import {
    defaultTablePreferences,
    hiddenFromVisibility,
    readTablePreferences,
    sanitizeHiddenColumns,
    visibilityFromHidden,
    writeTablePreferences,
} from '@/lib/table-preferences';
import { Button } from '@/Components/ui/button';
import { Checkbox } from '@/Components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/Components/ui/dialog';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/Components/ui/select';
import { Skeleton } from '@/Components/ui/skeleton';
import DataTableColumns from './DataTableColumns.vue';
import DataTableSearch from './DataTableSearch.vue';
import ExportMenu from './ExportMenu.vue';
import { useTableExport } from './useTableExport';

const {
    columns,
    data,
    total,
    page,
    perPage,
    search,
    sort,
    getRowId = undefined,
    loading = false,
    busy = false,
    title = undefined,
    description = undefined,
    searchPlaceholder = 'Search…',
    filterCount = 0,
    hasActiveFilters = false,
    perPageOptions = [10, 15, 25, 50],
    exportFormats = ['csv', 'xlsx', 'pdf'],
    exportHref = undefined,
    selectionLabel = undefined,
    rowState = undefined,
    error = undefined,
    actionError = null,
    retryable = false,
    resettable = false,
    emptyTitle = undefined,
    emptyDescription = undefined,
    canBulkDelete = false,
    canBulkRestore = false,
    selectable = false,
    keepSelectionForSameRows = false,
    deleteDescription = 'Deleted rows can be restored later from the same list. This action is applied to every selected row.',
    preferencesKey = undefined,
} = defineProps<{
    columns: readonly SimpleColumn<TData>[];
    data: readonly TData[];
    total: number;
    page: number;
    perPage: number;
    search: string;
    sort: ServerTableSort | null;
    /** Stable row key. Defaults to `uuid`, then `id`, then the page index. */
    getRowId?: (row: TData) => string;
    /** A URL-owned visit is in flight: rows become skeletons. */
    loading?: boolean;
    /** A mutation is in flight: rows stay, controls lock. */
    busy?: boolean;
    title?: string;
    description?: string;
    searchPlaceholder?: string;
    filterCount?: number;
    hasActiveFilters?: boolean;
    perPageOptions?: readonly number[];
    exportFormats?: readonly ExportFormat[];
    /** Download URL for a format. Without it the export menu is hidden. */
    exportHref?: (format: string) => string;
    selectionLabel?: (row: TData) => string;
    /** `deleted` tints a soft-deleted row; the page also renders a status tag. */
    rowState?: (row: TData) => 'default' | 'deleted';
    /** Load error for a query-backed table; `retryable` adds a retry button. */
    error?: string | null;
    /** A failed action that must keep the rows on screen. */
    actionError?: string | null;
    retryable?: boolean;
    /** Offers "Clear filters" when no `filters` slot is provided. */
    resettable?: boolean;
    emptyTitle?: string;
    emptyDescription?: string;
    canBulkDelete?: boolean;
    canBulkRestore?: boolean;
    /** Show selection even without a bulk action (for `selectionChange`). */
    selectable?: boolean;
    /**
     * Keep the selection when a response brings back the same rows in the same
     * state, as a refused bulk action does. Needs stable row ids, and no bulk
     * action that edits a row in place.
     */
    keepSelectionForSameRows?: boolean;
    deleteDescription?: string;
    /** localStorage namespace for hidden columns and density. */
    preferencesKey?: string;
}>();

const emit = defineEmits<{
    'update:page': [page: number];
    'update:perPage': [perPage: number];
    'update:search': [search: string];
    'update:sort': [sort: ServerTableSort | null];
    bulkDelete: [rows: TData[]];
    bulkRestore: [rows: TData[]];
    selectionChange: [ids: string[], rows: TData[]];
    resetFilters: [];
    retry: [];
}>();

const slots = useSlots();

// Preferences are read once: the table needs initial visibility at creation.
const stored =
    preferencesKey === undefined ? defaultTablePreferences() : readTablePreferences(preferencesKey);
const density = shallowRef(stored.density);

const table = useServerTable<TData>({
    columns: () => columns,
    data: () => data,
    total: () => total,
    page: () => page,
    perPage: () => perPage,
    sort: () => sort,
    getRowId,
    initialColumnVisibility: visibilityFromHidden(
        sanitizeHiddenColumns(
            stored.hidden,
            columns.map((column) => ({ id: columnId(column), hidable: column.hidable !== false })),
        ),
    ),
    onPageChange: (next) => emit('update:page', next),
    onPerPageChange: (next) => emit('update:perPage', next),
    onSortChange: (next) => emit('update:sort', next),
});

const { rows, selectedRows, visibleColumns, pageCount } = table;

watch([table.columnVisibility, density], () => {
    if (preferencesKey !== undefined) {
        writeTablePreferences(preferencesKey, {
            hidden: hiddenFromVisibility({ ...table.columnVisibility.value }),
            density: density.value,
        });
    }
});

const commitSearch = (value: string): void => {
    table.clearSelection();
    emit('update:search', value);
};

// Selection is page-scoped: a refetch or back/forward replaces the rows.
const rowsShown = computed(() =>
    rows.value.map((row) => `${row.id}:${rowState?.(row.original) ?? ''}`).join('|'),
);

watch(
    () => (keepSelectionForSameRows ? rowsShown.value : data),
    () => table.clearSelection(),
);
watch([() => search, () => page, () => perPage, () => sort?.field, () => sort?.direction], () =>
    table.clearSelection(),
);

watch(
    () => selectedRows.value.map((row, index) => getRowId?.(row) ?? String(index)).join('|'),
    () => {
        const selected = rows.value.filter((row) => row.selected);
        emit(
            'selectionChange',
            selected.map((row) => row.id),
            selected.map((row) => row.original),
        );
    },
);

/*
 * Bulk actions follow `rowState`: a deleted row cannot be deleted again, so
 * "Delete 2 records?" matches what the server will actually change.
 */
const rowsIn = (state: 'default' | 'deleted'): TData[] =>
    rowState === undefined
        ? selectedRows.value
        : selectedRows.value.filter((row) => rowState(row) === state);
const bulkDeleteRows = computed(() => rowsIn('default'));
const bulkRestoreRows = computed(() => rowsIn('deleted'));

const hasBulkActions = computed(
    () => canBulkDelete || canBulkRestore || slots.bulkActions !== undefined,
);
const showSelection = computed(() => hasBulkActions.value || selectable);
const confirmDeleteOpen = shallowRef(false);

/*
 * A bulk action removes its own bar, and the focused button with it. The table
 * region outlives the reload, so focus lands there.
 */
const region = useTemplateRef<HTMLElement>('region');
let bulkConfirmed = false;

const askBulkDelete = (): void => {
    bulkConfirmed = false;
    confirmDeleteOpen.value = true;
};

const confirmDelete = (): void => {
    bulkConfirmed = true;
    confirmDeleteOpen.value = false;
    emit('bulkDelete', bulkDeleteRows.value);
};

const restoreSelected = (): void => {
    region.value?.focus();
    emit('bulkRestore', bulkRestoreRows.value);
};

/* Cancelled: back to the opener. Confirmed: the opener is about to go. */
const onDeleteDialogClosed = (event: Event): void => {
    if (bulkConfirmed) {
        event.preventDefault();
        region.value?.focus();
    }
};

const { exporting, error: exportError, download } = useTableExport();

const exportAs = (format: ExportFormat): void => {
    if (exportHref) {
        void download(exportHref(format), format);
    }
};

const controlsDisabled = computed(() => loading || busy);
const filtered = computed(() => hasActiveFilters || filterCount > 0 || search.trim() !== '');

// A stale deep link can point past the last page.
const shownPage = computed(() => Math.min(page, pageCount.value));
const pageOutOfRange = computed(() => data.length === 0 && total > 0 && page > pageCount.value);
const firstRow = computed(() => (data.length === 0 ? 0 : (shownPage.value - 1) * perPage + 1));
const lastRow = computed(() =>
    firstRow.value === 0 ? 0 : Math.min(firstRow.value + data.length - 1, total),
);

const columnCount = computed(
    () => visibleColumns.value.length + (showSelection.value ? 1 : 0) + (slots.rowActions ? 1 : 0),
);

const cellPadding = computed(() =>
    density.value === 'compact' ? 'px-3 py-1.5 sm:px-4 sm:py-2' : 'px-3 py-3 sm:px-4 sm:py-3.5',
);
const headerHeight = computed(() => (density.value === 'compact' ? 'h-9' : 'h-11'));
const emptyPadding = computed(() => (density.value === 'compact' ? 'py-12' : 'py-16'));
// Mirror the height on screen so the page does not jump when rows land.
const skeletonRows = computed(() =>
    data.length > 0 ? Math.min(data.length, perPage) : Math.min(perPage, 15),
);

const ALIGN: Record<ColumnAlign, { text: string; flex: string }> = {
    left: { text: 'text-left', flex: 'justify-start' },
    center: { text: 'text-center', flex: 'justify-center' },
    right: { text: 'text-right', flex: 'justify-end' },
};

// Literal classes: Tailwind scans source text.
const HIDE_BELOW = {
    sm: 'hidden sm:table-cell',
    md: 'hidden md:table-cell',
    lg: 'hidden lg:table-cell',
    xl: 'hidden xl:table-cell',
} as const;

const headerType = 'text-xs font-semibold tracking-normal text-surface-600 dark:text-surface-300';

const hideClass = (column: SimpleColumn<TData>): string | undefined =>
    column.hideBelow && HIDE_BELOW[column.hideBelow];

const sortDirection = (column: SimpleColumn<TData>): 'asc' | 'desc' | null =>
    sort !== null && sort.field === (column.sortKey ?? column.accessorKey) ? sort.direction : null;

const ARIA_SORT = { asc: 'ascending', desc: 'descending' } as const;

const cellValue = (row: TData, column: SimpleColumn<TData>): unknown =>
    (row as Record<string, unknown>)[column.accessorKey];

/*
 * One persistent live region says what the table shows, including "nothing":
 * the footer is gone when there are no records, so it cannot announce that.
 */
const announcement = computed(() => {
    if (loading) {
        return 'Loading table rows';
    }

    if (busy) {
        return 'Updating table rows';
    }

    if (error) {
        return '';
    }

    if (data.length === 0) {
        if (total > 0) {
            return 'This page is empty';
        }

        return filtered.value ? 'No matching records' : 'No records yet';
    }

    return `Showing ${firstRow.value} to ${lastRow.value} of ${total} records`;
});

/*
 * Controls that start a visit use `aria-disabled`, never `disabled`: disabling
 * the focused button drops keyboard focus on the document (WCAG 2.4.3).
 */
const atFirstPage = computed(() => page <= 1);
const atLastPage = computed(() => page >= pageCount.value);

const sortBy = (id: string): void => {
    if (!controlsDisabled.value) {
        table.toggleSort(id);
    }
};

const goToPage = (next: number, unavailable: boolean): void => {
    if (!unavailable && !loading) {
        table.clearSelection();
        table.setPage(next);
    }
};

const changePerPage = (value: unknown): void => {
    if (!controlsDisabled.value) {
        table.clearSelection();
        table.setPerPage(Number(value));
    }
};

const rowsPerPageId = useId();
</script>

<template>
    <section
        :aria-busy="loading || busy || undefined"
        class="border-aq-content-line bg-aq-card max-w-full min-w-0 overflow-hidden rounded-xl border shadow-sm"
    >
        <p class="sr-only" role="status" aria-live="polite">{{ announcement }}</p>

        <header class="border-aq-shell-line border-b px-4 py-4 sm:px-5">
            <div v-if="title || description" class="mb-3.5">
                <h2
                    v-if="title"
                    class="text-surface-900 dark:text-surface-0 text-base font-semibold tracking-tight"
                >
                    {{ title }}
                </h2>
                <p v-if="description" class="text-surface-600 dark:text-surface-300 mt-0.5 text-sm">
                    {{ description }}
                </p>
            </div>

            <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div class="flex flex-1 flex-wrap items-center gap-2">
                    <DataTableSearch
                        :search="search"
                        :placeholder="searchPlaceholder"
                        @commit="commitSearch"
                    />

                    <slot name="views" />
                </div>

                <div class="flex flex-wrap items-center gap-2 sm:ml-auto">
                    <slot name="actions" />
                    <DataTableColumns
                        v-model:density="density"
                        :columns="columns"
                        :visibility="table.columnVisibility.value"
                        @toggle="table.toggleColumn"
                        @show-all="table.showAllColumns"
                    />
                    <ExportMenu
                        v-if="exportHref && exportFormats.length > 0"
                        :formats="exportFormats"
                        :exporting="exporting"
                        :disabled="controlsDisabled"
                        @select="exportAs"
                    />
                </div>
            </div>

            <div
                v-if="$slots.filters || (resettable && filtered)"
                class="border-aq-shell-line/60 mt-3.5 border-t pt-3.5"
            >
                <slot name="filters">
                    <Button
                        variant="outline"
                        class="h-9"
                        :disabled="controlsDisabled"
                        @click="emit('resetFilters')"
                    >
                        Clear filters{{ filterCount > 0 ? ` (${filterCount})` : '' }}
                    </Button>
                </slot>
            </div>
        </header>

        <div
            v-if="exportError || actionError"
            role="alert"
            class="border-aq-shell-line bg-destructive/5 text-destructive border-b px-4 py-2.5 text-sm font-medium sm:px-5"
        >
            {{ exportError ?? actionError }}
        </div>

        <div
            v-if="hasBulkActions && selectedRows.length > 0"
            class="border-aq-shell-line bg-aq-accent/5 dark:bg-aq-accent/10 border-b px-4 py-2.5 sm:px-5"
        >
            <div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div class="flex items-center gap-3">
                    <span
                        :title="
                            selectionLabel ? selectedRows.map(selectionLabel).join(', ') : undefined
                        "
                        class="text-surface-900 dark:text-surface-0 text-sm font-semibold tabular-nums"
                    >
                        {{ selectedRows.length }} selected
                    </span>
                    <Button
                        size="sm"
                        variant="ghost"
                        class="text-surface-600 dark:text-surface-300 h-7 px-2 text-xs"
                        :disabled="controlsDisabled"
                        @click="table.clearSelection"
                    >
                        Clear selection
                    </Button>
                </div>
                <div class="flex items-center gap-2">
                    <slot name="bulkActions" :rows="selectedRows" :clear="table.clearSelection" />
                    <Button
                        v-if="canBulkRestore && bulkRestoreRows.length > 0"
                        size="sm"
                        variant="outline"
                        :disabled="controlsDisabled"
                        @click="restoreSelected"
                    >
                        <RefreshCw class="mr-1.5 size-3.5" aria-hidden="true" />
                        Restore
                    </Button>
                    <Button
                        v-if="canBulkDelete && bulkDeleteRows.length > 0"
                        size="sm"
                        variant="destructive"
                        :disabled="controlsDisabled"
                        @click="askBulkDelete"
                    >
                        <Trash2 class="mr-1.5 size-3.5" aria-hidden="true" />
                        Delete
                    </Button>
                </div>
            </div>
        </div>

        <div
            ref="region"
            role="region"
            :aria-label="title ?? 'Data table'"
            tabindex="0"
            class="focus-visible:outline-aq-focus max-w-full overflow-x-auto overscroll-x-contain contain-paint transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
        >
            <table class="w-full min-w-full border-collapse text-left text-sm">
                <thead class="bg-surface-50/90 dark:bg-surface-800/70">
                    <tr class="border-aq-shell-line border-b">
                        <th
                            v-if="showSelection"
                            scope="col"
                            :class="cn(headerHeight, 'w-12 px-3 text-center align-middle sm:px-4')"
                        >
                            <Checkbox
                                :model-value="
                                    table.allSelected.value
                                        ? true
                                        : table.someSelected.value
                                          ? 'indeterminate'
                                          : false
                                "
                                :disabled="controlsDisabled || data.length === 0"
                                aria-label="Select all rows on this page"
                                class="cursor-pointer"
                                @update:model-value="table.toggleAll($event === true)"
                            />
                        </th>
                        <th
                            v-for="column in visibleColumns"
                            :key="columnId(column)"
                            scope="col"
                            :aria-sort="
                                column.sortable === false
                                    ? undefined
                                    : sortDirection(column)
                                      ? ARIA_SORT[sortDirection(column)!]
                                      : 'none'
                            "
                            :class="
                                cn(
                                    headerHeight,
                                    'px-3 align-middle whitespace-nowrap sm:px-4',
                                    headerType,
                                    ALIGN[column.align ?? 'left'].text,
                                    column.width,
                                    hideClass(column),
                                    column.headerClassName,
                                )
                            "
                        >
                            <button
                                v-if="column.sortable !== false"
                                type="button"
                                :aria-disabled="controlsDisabled || undefined"
                                :class="
                                    cn(
                                        'group/head -my-1 flex w-full items-center gap-1.5 rounded-sm py-1 transition-colors duration-150 motion-reduce:transition-none',
                                        headerType,
                                        'hover:text-surface-900 focus-visible:outline-aq-focus dark:hover:text-surface-100 focus-visible:outline-2 focus-visible:outline-offset-2 aria-disabled:cursor-not-allowed aria-disabled:opacity-60',
                                        ALIGN[column.align ?? 'left'].flex,
                                        sortDirection(column) &&
                                            'text-surface-900 dark:text-surface-0',
                                    )
                                "
                                @click="sortBy(columnId(column))"
                            >
                                {{ column.header }}
                                <ChevronUp
                                    v-if="sortDirection(column) === 'asc'"
                                    class="text-aq-accent size-3.5 shrink-0"
                                    aria-hidden="true"
                                />
                                <ChevronDown
                                    v-else-if="sortDirection(column) === 'desc'"
                                    class="text-aq-accent size-3.5 shrink-0"
                                    aria-hidden="true"
                                />
                                <ChevronsUpDown
                                    v-else
                                    class="size-3.5 shrink-0 opacity-30 transition-opacity duration-150 group-hover/head:opacity-70 group-focus-visible/head:opacity-70 motion-reduce:transition-none"
                                    aria-hidden="true"
                                />
                            </button>
                            <template v-else>{{ column.header }}</template>
                        </th>
                        <th
                            v-if="$slots.rowActions"
                            scope="col"
                            :class="cn(headerHeight, 'w-16 px-3 text-right align-middle sm:px-4')"
                        >
                            <span class="sr-only">Actions</span>
                        </th>
                    </tr>
                </thead>
                <tbody>
                    <template v-if="loading">
                        <tr
                            v-for="index in skeletonRows"
                            :key="`skeleton-${index}`"
                            class="border-aq-shell-line/70 border-b last:border-b-0"
                        >
                            <td v-if="showSelection" :class="cn('w-12', cellPadding)">
                                <Skeleton class="size-4 rounded-sm" />
                            </td>
                            <td
                                v-for="(column, position) in visibleColumns"
                                :key="columnId(column)"
                                :class="cn(cellPadding, column.className, hideClass(column))"
                            >
                                <Skeleton
                                    :class="
                                        cn(
                                            'h-4',
                                            position === 0 ? 'w-40' : 'w-24',
                                            column.align === 'right' && 'ml-auto',
                                        )
                                    "
                                />
                            </td>
                            <td v-if="$slots.rowActions" :class="cn('w-16', cellPadding)">
                                <Skeleton class="ml-auto size-4 rounded-sm" />
                            </td>
                        </tr>
                    </template>

                    <tr v-else-if="error">
                        <td :colspan="columnCount" :class="cn('px-4 text-center', emptyPadding)">
                            <p role="alert" class="text-destructive text-sm font-medium">
                                {{ error }}
                            </p>
                            <Button
                                v-if="retryable"
                                size="sm"
                                variant="outline"
                                class="mt-4"
                                @click="emit('retry')"
                            >
                                Try again
                            </Button>
                        </td>
                    </tr>

                    <tr v-else-if="pageOutOfRange">
                        <td :colspan="columnCount" :class="cn('px-4 text-center', emptyPadding)">
                            <p class="text-surface-900 dark:text-surface-0 text-sm font-medium">
                                This page is empty
                            </p>
                            <p class="text-surface-600 dark:text-surface-300 mt-1 text-sm">
                                The list shrank while you were here.
                                <span class="font-medium tabular-nums">{{ total }}</span>
                                {{ total === 1 ? 'record remains' : 'records remain' }}.
                            </p>
                            <Button
                                size="sm"
                                variant="outline"
                                class="mt-4"
                                @click="emit('update:page', pageCount)"
                            >
                                Go to page {{ pageCount }}
                            </Button>
                        </td>
                    </tr>

                    <tr v-else-if="data.length === 0">
                        <td :colspan="columnCount" :class="cn('px-4 text-center', emptyPadding)">
                            <slot name="empty">
                                <p class="text-surface-900 dark:text-surface-0 text-sm font-medium">
                                    {{
                                        emptyTitle ??
                                        (filtered ? 'No matching records' : 'No records yet')
                                    }}
                                </p>
                                <p class="text-surface-600 dark:text-surface-300 mt-1 text-sm">
                                    {{
                                        emptyDescription ??
                                        (filtered
                                            ? 'Try a different search or clear the filters.'
                                            : 'Records will appear here once they are created.')
                                    }}
                                </p>
                            </slot>
                            <div v-if="$slots.emptyAction" class="mt-4 flex justify-center">
                                <slot name="emptyAction" />
                            </div>
                        </td>
                    </tr>

                    <template v-else>
                        <tr
                            v-for="row in rows"
                            :key="row.id"
                            :data-state="row.selected ? 'selected' : undefined"
                            :data-deleted="
                                rowState?.(row.original) === 'deleted' ? 'true' : undefined
                            "
                            :class="
                                cn(
                                    'border-aq-shell-line/70 border-b transition-colors duration-150 last:border-b-0 motion-reduce:transition-none',
                                    rowState?.(row.original) === 'deleted'
                                        ? 'bg-aq-danger/5 hover:bg-aq-danger/10 dark:bg-aq-danger/10 dark:hover:bg-aq-danger/15'
                                        : 'hover:bg-surface-50/90 dark:hover:bg-surface-800/40',
                                    row.selected &&
                                        'bg-aq-accent/5 hover:bg-aq-accent/10 dark:bg-aq-accent/10 dark:hover:bg-aq-accent/15',
                                )
                            "
                        >
                            <td
                                v-if="showSelection"
                                :class="
                                    cn(
                                        'w-12 text-center align-middle',
                                        cellPadding,
                                        rowState?.(row.original) === 'deleted' &&
                                            'border-l-aq-danger/60 border-l-2',
                                    )
                                "
                            >
                                <Checkbox
                                    :model-value="row.selected"
                                    :disabled="controlsDisabled"
                                    :aria-label="
                                        selectionLabel
                                            ? `Select ${selectionLabel(row.original)}`
                                            : 'Select row'
                                    "
                                    class="cursor-pointer"
                                    @update:model-value="table.toggleRow(row.id, $event === true)"
                                />
                            </td>
                            <td
                                v-for="(column, position) in visibleColumns"
                                :key="columnId(column)"
                                :class="
                                    cn(
                                        cellPadding,
                                        'text-surface-700 dark:text-surface-200 align-middle text-sm leading-5',
                                        ALIGN[column.align ?? 'left'].text,
                                        column.width,
                                        column.className,
                                        hideClass(column),
                                        position === 0 &&
                                            !showSelection &&
                                            rowState?.(row.original) === 'deleted' &&
                                            'border-l-aq-danger/60 border-l-2',
                                    )
                                "
                            >
                                <slot
                                    :name="`cell-${columnId(column)}`"
                                    :row="row.original"
                                    :value="cellValue(row.original, column)"
                                >
                                    {{ cellValue(row.original, column) }}
                                </slot>
                            </td>
                            <td
                                v-if="$slots.rowActions"
                                :class="cn('w-16 text-right align-middle', cellPadding)"
                            >
                                <slot name="rowActions" :row="row.original" />
                            </td>
                        </tr>
                    </template>
                </tbody>
            </table>
        </div>

        <div
            v-if="total > 0"
            class="border-aq-shell-line flex flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5"
        >
            <p class="text-surface-600 dark:text-surface-300 text-xs">
                <template v-if="firstRow === 0">
                    This page is empty ·
                    <span class="text-surface-900 dark:text-surface-0 font-medium tabular-nums">
                        {{ total }}
                    </span>
                    {{ total === 1 ? 'record' : 'records' }}
                </template>
                <template v-else>
                    Showing
                    <span class="text-surface-900 dark:text-surface-0 font-medium tabular-nums">
                        {{ firstRow }}–{{ lastRow }}
                    </span>
                    of
                    <span class="text-surface-900 dark:text-surface-0 font-medium tabular-nums">
                        {{ total }}
                    </span>
                </template>
            </p>

            <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
                <div class="flex items-center gap-2">
                    <span
                        :id="rowsPerPageId"
                        class="text-surface-600 dark:text-surface-300 text-xs"
                    >
                        Rows per page
                    </span>
                    <Select :model-value="String(perPage)" @update:model-value="changePerPage">
                        <SelectTrigger class="h-8 w-18" :aria-labelledby="rowsPerPageId">
                            <SelectValue>{{ perPage }}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem
                                v-for="option in perPageOptions"
                                :key="option"
                                :value="String(option)"
                            >
                                {{ option }}
                            </SelectItem>
                        </SelectContent>
                    </Select>
                </div>

                <div class="flex items-center gap-1.5">
                    <Button
                        size="icon-sm"
                        variant="outline"
                        class="size-8 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
                        aria-label="Previous page"
                        :aria-disabled="atFirstPage || loading || undefined"
                        @click="goToPage(shownPage - 1, atFirstPage)"
                    >
                        <ChevronLeft class="size-4" aria-hidden="true" />
                    </Button>
                    <span class="text-surface-600 dark:text-surface-300 px-1 text-xs tabular-nums">
                        Page {{ shownPage }} of {{ pageCount }}
                    </span>
                    <Button
                        size="icon-sm"
                        variant="outline"
                        class="size-8 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
                        aria-label="Next page"
                        :aria-disabled="atLastPage || loading || undefined"
                        @click="goToPage(shownPage + 1, atLastPage)"
                    >
                        <ChevronRight class="size-4" aria-hidden="true" />
                    </Button>
                </div>
            </div>
        </div>

        <Dialog v-model:open="confirmDeleteOpen">
            <DialogContent class="sm:max-w-md" @close-auto-focus="onDeleteDialogClosed">
                <DialogHeader>
                    <DialogTitle>
                        Delete {{ bulkDeleteRows.length }}
                        {{ bulkDeleteRows.length === 1 ? 'record' : 'records' }}?
                    </DialogTitle>
                    <DialogDescription>{{ deleteDescription }}</DialogDescription>
                </DialogHeader>
                <DialogFooter>
                    <Button variant="outline" @click="confirmDeleteOpen = false">Cancel</Button>
                    <Button
                        variant="destructive"
                        :disabled="controlsDisabled"
                        @click="confirmDelete"
                    >
                        Delete
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    </section>
</template>
