/**
 * Shared TanStack Table v9 adapter for the DataTable kit.
 *
 * The architecture suite keeps `@tanstack/vue-table` out of `Components/` and
 * `Pages/`; the table instance lives here. It owns table presentation state
 * only — rows and totals still arrive from the page (Inertia props), never from
 * a fetch in this module.
 *
 * Server-first contract:
 *   - one already-processed page in `data`
 *   - `manualPagination` + `rowCount`
 *   - `manualSorting` + controlled sorting state
 *   - no sorted/paginated/filtered row models
 */
import {
    computed,
    shallowRef,
    toValue,
    type ComputedRef,
    type MaybeRefOrGetter,
    type Ref,
} from 'vue';
import {
    columnVisibilityFeature,
    functionalUpdate,
    rowPaginationFeature,
    rowSelectionFeature,
    rowSortingFeature,
    tableFeatures,
    useTable,
    type ColumnDef,
    type ColumnVisibilityState,
    type PaginationState,
    type RowData,
    type RowSelectionState,
    type SortingState,
    type Updater,
} from '@tanstack/vue-table';

export type { RowData } from '@tanstack/vue-table';

/** Horizontal alignment for a column; headers inherit the cell alignment. */
export type ColumnAlign = 'left' | 'center' | 'right';

/**
 * One server column. `sortable` defaults to `true`. Custom cell markup is a
 * `#cell-{id}` slot on the table, not a render function here.
 */
export interface SimpleColumn<TData> {
    accessorKey: Extract<keyof TData, string>;
    header: string;
    /**
     * Stable identity for the column. Defaults to `accessorKey`.
     *
     * Use this when the display column and the sort field differ, so column
     * visibility and user preferences are keyed by the thing the user sees
     * (`name`) instead of a database field (`first_name`).
     */
    id?: string;
    /** Server field to sort by when it differs from `accessorKey`. */
    sortKey?: string;
    /**
     * Set `false` to keep the column out of the visibility menu. The identity
     * column should stay visible: a table of rows with no label is not a view.
     */
    hidable?: boolean;
    /** Set `false` for actions, badges or computed columns the server cannot sort. */
    sortable?: boolean;
    /** Text left (default), numbers right, short statuses centre. */
    align?: ColumnAlign;
    /** Width utility for the column, e.g. `w-24`. */
    width?: string;
    /** Extra classes for every body cell in this column. */
    className?: string;
    /** Extra classes for this column's header cell. */
    headerClassName?: string;
    /**
     * Progressive disclosure: hide the whole column (header AND body) below the
     * given breakpoint. A phone gets fewer, wider columns instead of a table
     * that is 3× the viewport. Declare it here, not twice.
     */
    hideBelow?: 'sm' | 'md' | 'lg' | 'xl';
}

export interface ServerTableSort {
    field: string;
    direction: 'asc' | 'desc';
}

export interface ServerTableOptions<TData extends RowData> {
    columns: MaybeRefOrGetter<readonly SimpleColumn<TData>[]>;
    data: MaybeRefOrGetter<readonly TData[]>;
    total: MaybeRefOrGetter<number>;
    page: MaybeRefOrGetter<number>;
    perPage: MaybeRefOrGetter<number>;
    sort: MaybeRefOrGetter<ServerTableSort | null>;
    getRowId?: (row: TData) => string;
    /** Hydration point for a persisted per-column visibility preference. */
    initialColumnVisibility?: Readonly<Record<string, boolean>>;
    onPageChange: (page: number) => void;
    onPerPageChange: (perPage: number) => void;
    onSortChange: (sort: ServerTableSort | null) => void;
}

export interface ServerTableRow<TData> {
    id: string;
    original: TData;
    selected: boolean;
}

export interface ServerTable<TData> {
    /** The server rows, in the order received. */
    rows: ComputedRef<ServerTableRow<TData>[]>;
    selectedRows: ComputedRef<TData[]>;
    allSelected: ComputedRef<boolean>;
    someSelected: ComputedRef<boolean>;
    columnVisibility: Readonly<Ref<Readonly<Record<string, boolean>>>>;
    visibleColumns: ComputedRef<readonly SimpleColumn<TData>[]>;
    pageCount: ComputedRef<number>;
    toggleRow: (id: string, selected: boolean) => void;
    toggleAll: (selected: boolean) => void;
    clearSelection: () => void;
    toggleColumn: (id: string, visible: boolean) => void;
    showAllColumns: () => void;
    toggleSort: (columnId: string) => void;
    setPage: (page: number) => void;
    setPerPage: (perPage: number) => void;
}

/**
 * Only the slices this kit uses. No row models: the server already applied
 * filtering, sorting and pagination to `data`.
 */
const features = tableFeatures({
    columnVisibilityFeature,
    rowPaginationFeature,
    rowSortingFeature,
    rowSelectionFeature,
});

export const columnId = <TData>(column: SimpleColumn<TData>): string =>
    column.id ?? column.accessorKey;

/**
 * `uuid`/`id` are the stable application IDs. The index fallback keeps the
 * table usable for an ad-hoc row without an ID, but selection then only holds
 * for the current page; pass `getRowId` when a row has a different key.
 */
const defaultGetRowId = (row: unknown, index: number): string => {
    if (typeof row === 'object' && row !== null) {
        const record = row as Record<string, unknown>;
        const id = record.uuid ?? record.id;

        if (typeof id === 'string' || typeof id === 'number') {
            return String(id);
        }
    }

    return String(index);
};

export function useServerTable<TData extends RowData>(
    options: ServerTableOptions<TData>,
): ServerTable<TData> {
    const rowSelection = shallowRef<RowSelectionState>({});
    const columnVisibility = shallowRef<ColumnVisibilityState>({
        ...options.initialColumnVisibility,
    });

    const columns = computed(() => toValue(options.columns));
    const data = computed(() => [...toValue(options.data)]);

    const columnDefs = computed<ColumnDef<typeof features, TData>[]>(() =>
        columns.value.map((column) => ({
            id: columnId(column),
            accessorFn: (row: TData) => (row as Record<string, unknown>)[column.accessorKey],
            header: column.header,
            enableSorting: column.sortable !== false,
            enableHiding: column.hidable !== false,
        })),
    );

    const pagination = computed<PaginationState>(() => ({
        pageIndex: Math.max(0, toValue(options.page) - 1),
        pageSize: toValue(options.perPage),
    }));

    /*
     * The server speaks database fields (`first_name`); the table speaks stable
     * column ids (`name`). Translate on the way in and out so the header shows
     * the sorted state without leaking a DB field into column preferences.
     */
    const sorting = computed<SortingState>(() => {
        const sort = toValue(options.sort);

        if (sort === null) {
            return [];
        }

        const column = columns.value.find(
            (entry) => (entry.sortKey ?? entry.accessorKey) === sort.field,
        );

        return [{ id: column ? columnId(column) : sort.field, desc: sort.direction === 'desc' }];
    });

    const table = useTable({
        features,
        get columns() {
            return columnDefs.value;
        },
        data,
        get rowCount() {
            return toValue(options.total);
        },
        manualPagination: true,
        manualSorting: true,
        autoResetPageIndex: false,
        enableMultiSort: false,
        enableSortingRemoval: false,
        enableRowSelection: true,
        getRowId: options.getRowId ?? defaultGetRowId,
        state: {
            get pagination() {
                return pagination.value;
            },
            get sorting() {
                return sorting.value;
            },
            get rowSelection() {
                return rowSelection.value;
            },
            get columnVisibility() {
                return columnVisibility.value;
            },
        },
        onPaginationChange: (updater: Updater<PaginationState>) => {
            const current = pagination.value;
            const next = functionalUpdate(updater, current);

            if (next.pageSize !== current.pageSize) {
                options.onPerPageChange(next.pageSize);

                return;
            }

            if (next.pageIndex !== current.pageIndex) {
                options.onPageChange(next.pageIndex + 1);
            }
        },
        onSortingChange: (updater: Updater<SortingState>) => {
            const first = functionalUpdate(updater, sorting.value)[0];
            rowSelection.value = {};

            if (first === undefined) {
                options.onSortChange(null);

                return;
            }

            const column = columns.value.find((entry) => columnId(entry) === first.id);

            options.onSortChange({
                field: column?.sortKey ?? column?.accessorKey ?? first.id,
                direction: first.desc ? 'desc' : 'asc',
            });
        },
        onColumnVisibilityChange: (updater: Updater<ColumnVisibilityState>) => {
            columnVisibility.value = functionalUpdate(updater, columnVisibility.value);
        },
        onRowSelectionChange: (updater: Updater<RowSelectionState>) => {
            rowSelection.value = functionalUpdate(updater, rowSelection.value);
        },
    });

    const rowIds = computed(() =>
        data.value.map((row, index) =>
            options.getRowId ? options.getRowId(row) : defaultGetRowId(row, index),
        ),
    );

    const rows = computed(() =>
        data.value.map((original, index) => {
            const id = rowIds.value[index] ?? String(index);

            return { id, original, selected: rowSelection.value[id] === true };
        }),
    );

    // Only rows on screen count: a bulk action never touches what is not shown.
    const selectedRows = computed(() =>
        rows.value.filter((row) => row.selected).map((row) => row.original),
    );

    return {
        rows,
        selectedRows,
        allSelected: computed(
            () => rows.value.length > 0 && selectedRows.value.length === rows.value.length,
        ),
        someSelected: computed(
            () => selectedRows.value.length > 0 && selectedRows.value.length < rows.value.length,
        ),
        columnVisibility,
        visibleColumns: computed(() =>
            columns.value.filter((column) => columnVisibility.value[columnId(column)] !== false),
        ),
        pageCount: computed(() => Math.max(1, table.getPageCount())),
        toggleRow: (id, selected) => {
            const next = { ...rowSelection.value };

            if (selected) {
                next[id] = true;
            } else {
                delete next[id];
            }

            rowSelection.value = next;
        },
        toggleAll: (selected) => {
            rowSelection.value = selected
                ? Object.fromEntries(rowIds.value.map((id) => [id, true as const]))
                : {};
        },
        clearSelection: () => {
            rowSelection.value = {};
        },
        toggleColumn: (id, visible) => {
            columnVisibility.value = { ...columnVisibility.value, [id]: visible };
        },
        showAllColumns: () => {
            columnVisibility.value = {};
        },
        toggleSort: (id) => {
            table.getColumn(id)?.toggleSorting();
        },
        setPage: (next) => table.setPageIndex(next - 1),
        setPerPage: (perPage) => table.setPageSize(perPage),
    };
}
