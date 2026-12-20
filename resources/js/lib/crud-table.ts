/**
 * The CRUD table controller: one composable for every list screen.
 *
 * The URL is the single source of truth. State is derived from it, so reload,
 * browser back/forward, a pasted link and a saved view all resolve to the same
 * table without a watcher copying server props into local state.
 *
 * Every setter writes the whole state through `buildTableUrl`, which is what
 * keeps `search`, `sort`, `filter[...]`, `page` and `per_page` from erasing
 * each other. `exportUrl` reuses the same serialiser with `paginate: false`,
 * so an export always covers exactly what the screen shows.
 */
import { computed, readonly, shallowRef, watch, type ComputedRef, type Ref } from 'vue';
import { router, usePage } from '@inertiajs/vue3';
import { requestJson, userMessage } from '@/lib/http';
import {
    buildTableUrl,
    countActiveFilters,
    isBlankFilter,
    parseTableParams,
    type TableFilters,
    type TableFilterValue,
    type TableState,
    type TableSort,
} from '@/lib/table';
import { tablePreferencesKey } from '@/lib/table-preferences';
import {
    beginTableVisit,
    cancelPendingReload,
    endTableVisit,
    reloadCurrentPage,
    VISIT_TIMEOUT_MS,
} from '@/lib/visits';

export interface CrudTableOptions {
    /** The list endpoint, e.g. `/users`. Also the prefix of its exports. */
    endpoint: string;
    defaults?: {
        perPage?: number;
        sort?: TableSort | null;
    };
}

/** The sort shape `DataTableKit` speaks (`asc`/`desc`, not `1`/`-1`). */
export interface CrudTableSort {
    field: string;
    direction: 'asc' | 'desc';
}

/** Drop-in props and listeners for `DataTableKit`. */
export interface CrudTableKit {
    page: number;
    perPage: number;
    search: string;
    sort: CrudTableSort | null;
    /** localStorage namespace for column visibility and density. */
    preferencesKey: string;
    'onUpdate:page': (page: number) => void;
    'onUpdate:perPage': (perPage: number) => void;
    'onUpdate:search': (value: string) => void;
    'onUpdate:sort': (sort: CrudTableSort | null) => void;
}

export interface CrudTable {
    /** The current state, read from the URL (or the latest pending commit). */
    state: ComputedRef<TableState>;
    /** True while a visit this composable started is in flight. */
    pending: Readonly<Ref<boolean>>;
    /** A failed/timed-out table visit the page can surface next to the rows. */
    error: Readonly<Ref<string | null>>;
    /** Clears `error` and repeats the visit that failed. */
    retry: () => void;
    activeFilterCount: ComputedRef<number>;
    hasActiveFilters: ComputedRef<boolean>;
    /** Merge one filter; a blank value removes the key. Resets to page 1. */
    setFilter: (key: string, value: TableFilterValue) => void;
    /** Merge several filters atomically (date ranges, presets). Resets to page 1. */
    setFilters: (patch: TableFilters) => void;
    setSearch: (value: string) => void;
    setPage: (page: number) => void;
    setPerPage: (perPage: number) => void;
    setSort: (sort: TableSort | null) => void;
    /** Replace the whole view (used by a saved view). Always starts at page 1. */
    apply: (state: Partial<Omit<TableState, 'page'>>) => void;
    /** Clears search and filters; keeps the sort and the page size. */
    reset: () => void;
    /** `exportUrl('csv')` → the current filters, without pagination. */
    exportUrl: (format: string) => string;
    kitProps: ComputedRef<CrudTableKit>;
}

const MAX_PER_PAGE = 100;

const clampPerPage = (value: number): number => Math.min(MAX_PER_PAGE, Math.max(1, value));

export function useCrudTable({ endpoint, defaults }: CrudTableOptions): CrudTable {
    const page = usePage<{ perPage?: number }>();

    /*
     * The server is the authority on the page size it actually used. If it
     * echoes `perPage`, that beats every client default; otherwise the page
     * default applies. The URL still wins over both when `per_page` is present.
     */
    const defaultPerPage = computed(() => {
        const serverPerPage = page.props.perPage;

        return clampPerPage(
            typeof serverPerPage === 'number' ? serverPerPage : (defaults?.perPage ?? 15),
        );
    });
    const defaultSort: TableSort | null = defaults?.sort ?? null;
    const parseDefaults = () => ({ perPage: defaultPerPage.value, sort: defaultSort });

    /*
     * The URL only changes when the server answers. A second commit made while
     * the first visit is in flight must not rebase on the old URL and silently
     * drop the first change, so `desired` holds what the next response should
     * contain and every setter composes on top of it.
     */
    const desired = shallowRef<TableState | null>(null);
    const pending = shallowRef(false);
    const error = shallowRef<string | null>(null);
    let pendingCount = 0;
    /* The visit `error` is about, so a retry asks for it and not for the view before it. */
    let failedVisit: { next: TableState; replace: boolean } | null = null;

    const urlState = computed(() => parseTableParams(page.url, parseDefaults()));
    const state = computed(() => desired.value ?? urlState.value);

    const begin = (): void => {
        pendingCount += 1;
        pending.value = true;
    };

    const end = (): void => {
        pendingCount = Math.max(0, pendingCount - 1);

        if (pendingCount === 0) {
            desired.value = null;
            pending.value = false;
        }
    };

    // A back/forward navigation replaces the URL without passing through `end`.
    watch(
        () => page.url,
        () => {
            if (pendingCount === 0) {
                desired.value = null;
            }
        },
    );

    const visit = (next: TableState, replace = false): void => {
        cancelPendingReload(endpoint);
        error.value = null;
        desired.value = next;
        begin();
        beginTableVisit();

        let watchdog: number | null = null;
        let timedOut = false;

        const finish = (): void => {
            if (watchdog !== null) {
                window.clearTimeout(watchdog);
                watchdog = null;
            }

            endTableVisit();
            end();
        };

        try {
            router.visit(buildTableUrl(endpoint, next), {
                preserveScroll: true,
                preserveState: true,
                replace,
                onCancelToken: (token) => {
                    watchdog = window.setTimeout(() => {
                        timedOut = true;
                        token.cancel();
                    }, VISIT_TIMEOUT_MS);
                },
                onCancel: () => {
                    if (timedOut) {
                        failedVisit = { next, replace };
                        error.value =
                            'The request is taking too long. Check your connection and try again.';
                    }
                },
                onFinish: finish,
            });
        } catch (cause) {
            finish();
            throw cause;
        }
    };

    const retry = (): void => {
        if (failedVisit !== null) {
            visit(failedVisit.next, failedVisit.replace);
        }
    };

    const commit = (patch: Partial<TableState>, replace = false): void => {
        visit({ ...state.value, ...patch }, replace);
    };

    const setFilters = (patch: TableFilters): void => {
        const filters: TableFilters = { ...state.value.filters };

        for (const [key, value] of Object.entries(patch)) {
            if (isBlankFilter(value)) {
                delete filters[key];
                continue;
            }

            filters[key] = value;
        }

        commit({ filters, page: 1 });
    };

    const setSearch = (value: string): void => {
        const search = value.trim();

        if (search === state.value.search) {
            return;
        }

        // Debounced by the table input; `replace` keeps history free of one
        // entry per paused keystroke while back still restores the last visit.
        commit({ search, page: 1 }, true);
    };

    const setPage = (next: number): void => commit({ page: Math.max(1, next) });
    const setPerPage = (perPage: number): void =>
        commit({ perPage: clampPerPage(perPage), page: 1 });
    const setSort = (sort: TableSort | null): void => commit({ sort, page: 1 });

    const apply = (next: Partial<Omit<TableState, 'page'>>): void => {
        visit({
            page: 1,
            perPage: clampPerPage(next.perPage ?? defaultPerPage.value),
            search: (next.search ?? '').trim(),
            sort: next.sort ?? null,
            filters: { ...next.filters },
        });
    };

    /*
     * Order and page size are not filters, and `defaults` echoes the URL the
     * screen was opened with, so it cannot say what a bare endpoint would return.
     */
    const reset = (): void => {
        commit({ search: '', filters: {}, page: 1 }, true);
    };

    const exportUrl = (format: string): string =>
        buildTableUrl(`${endpoint}/export/${format}`, state.value, { paginate: false });

    const activeFilterCount = computed(() => countActiveFilters(state.value.filters));
    const preferencesKey = tablePreferencesKey(endpoint);

    const kitProps = computed<CrudTableKit>(() => ({
        page: state.value.page,
        perPage: state.value.perPage,
        search: state.value.search,
        sort:
            state.value.sort === null
                ? null
                : {
                      field: state.value.sort.field,
                      direction: state.value.sort.order === -1 ? 'desc' : 'asc',
                  },
        preferencesKey,
        'onUpdate:page': setPage,
        'onUpdate:perPage': setPerPage,
        'onUpdate:search': setSearch,
        'onUpdate:sort': (sort) =>
            setSort(
                sort === null
                    ? null
                    : { field: sort.field, order: sort.direction === 'desc' ? -1 : 1 },
            ),
    }));

    return {
        state,
        pending: readonly(pending),
        error: readonly(error),
        retry,
        activeFilterCount,
        hasActiveFilters: computed(
            () => activeFilterCount.value > 0 || state.value.search.trim() !== '',
        ),
        setFilter: (key, value) => setFilters({ [key]: value }),
        setFilters,
        setSearch,
        setPage,
        setPerPage,
        setSort,
        apply,
        reset,
        exportUrl,
        kitProps,
    };
}

export interface CrudBulkActionsOptions {
    deleteUrl?: string;
    restoreUrl?: string;
    /** Runs after the partial reload, e.g. to invalidate a client-owned panel. */
    onSettled?: () => void;
}

export interface CrudBulkActions {
    processing: Readonly<Ref<boolean>>;
    error: Readonly<Ref<string | null>>;
    deleteRows: (rows: readonly { uuid: string }[]) => void;
    restoreRows: (rows: readonly { uuid: string }[]) => void;
}

/**
 * Bulk delete/restore over a JSON endpoint, followed by an Inertia partial
 * reload of the current URL. The endpoint already answers 204 to a JSON
 * request, so this path never fights Inertia's redirect contract.
 */
export function useBulkActions({
    deleteUrl,
    restoreUrl,
    onSettled,
}: CrudBulkActionsOptions): CrudBulkActions {
    const processing = shallowRef(false);
    const error = shallowRef<string | null>(null);

    const run = async (
        url: string | undefined,
        rows: readonly { uuid: string }[],
    ): Promise<void> => {
        // One write at a time: a double click must not post the selection twice.
        if (url === undefined || rows.length === 0 || processing.value) {
            return;
        }

        processing.value = true;
        error.value = null;

        try {
            await requestJson(url, {
                method: 'POST',
                body: { uuids: rows.map((row) => row.uuid) },
            });
        } catch (cause) {
            error.value = userMessage(
                cause,
                'The bulk action could not be confirmed. Check the list before trying again.',
            );
        } finally {
            // A write that failed in transit may still have landed, so the rows
            // are read again either way. The URL and its filters stay put.
            reloadCurrentPage({
                only: ['rows', 'total', 'currentPage', 'perPage', 'filters'],
            });
            onSettled?.();
            processing.value = false;
        }
    };

    return {
        processing: readonly(processing),
        error: readonly(error),
        deleteRows: (rows) => void run(deleteUrl, rows),
        restoreRows: (rows) => void run(restoreUrl, rows),
    };
}
