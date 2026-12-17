// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises } from '@vue/test-utils';
import { renderComposable } from '@/test/composable';

/**
 * The CRUD controller is the one place where URL state, the server's echoed
 * `perPage` and the Inertia visit meet. A regression here silently changes
 * which records the screen *and* the export describe, so every setter is
 * asserted on the URL it produces, not on local state.
 */
const {
    visit,
    cancelPendingReload,
    reloadCurrentPage,
    requestJson,
    beginTableVisit,
    endTableVisit,
} = vi.hoisted(() => ({
    visit: vi.fn<
        (
            url: string,
            options?: {
                replace?: boolean;
                preserveState?: boolean;
                onCancelToken?: (token: { cancel: () => void }) => void;
                onCancel?: () => void;
                onFinish?: () => void;
            },
        ) => void
    >(),
    cancelPendingReload: vi.fn<(path?: string) => void>(),
    reloadCurrentPage: vi.fn<(options?: unknown) => void>(),
    requestJson: vi.fn<(path: string, options?: unknown) => Promise<unknown>>(),
    beginTableVisit: vi.fn<() => void>(),
    endTableVisit: vi.fn<() => void>(),
}));

const page: { url: string; props: { perPage?: number } } = { url: '/users', props: {} };

vi.mock('@inertiajs/vue3', () => ({
    usePage: () => page,
    router: { visit },
}));

vi.mock('@/lib/visits', () => ({
    beginTableVisit,
    cancelPendingReload,
    endTableVisit,
    reloadCurrentPage,
    VISIT_TIMEOUT_MS: 30_000,
    whenTableIdle: (callback: () => void) => callback(),
}));

vi.mock('@/lib/http', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/http')>();

    return { ...actual, requestJson };
});

import { useBulkActions, useCrudTable } from './crud-table';

const lastUrl = (): URL => new URL(String(visit.mock.calls.at(-1)?.[0]), 'http://localhost');
const lastOptions = (): {
    replace?: boolean;
    preserveState?: boolean;
    onCancelToken?: (token: { cancel: () => void }) => void;
    onCancel?: () => void;
    onFinish?: () => void;
} =>
    (visit.mock.calls.at(-1)?.[1] ?? {}) as {
        replace?: boolean;
        preserveState?: boolean;
        onCancelToken?: (token: { cancel: () => void }) => void;
        onCancel?: () => void;
        onFinish?: () => void;
    };

beforeEach(() => {
    visit.mockReset();
    cancelPendingReload.mockReset();
    reloadCurrentPage.mockReset();
    requestJson.mockReset();
    beginTableVisit.mockReset();
    endTableVisit.mockReset();
    requestJson.mockResolvedValue(null);
    page.url = '/users';
    page.props = {};
});

afterEach(() => {
    vi.useRealTimers();
});

describe('useCrudTable', () => {
    it('seeds the page size from the server prop, not from a client default', () => {
        page.props = { perPage: 25 };

        const { result: table } = renderComposable(() => useCrudTable({ endpoint: '/users' }));

        expect(table.state.value.perPage).toBe(25);
        expect(table.kitProps.value.preferencesKey).toBe('aq:table:users');
    });

    it('reads page, search, sort and filters back from the URL', () => {
        page.url =
            '/users?page=3&per_page=50&search=acme&sort=-created_at&filter[status]=active&filter[role][]=admin';

        const { result: table } = renderComposable(() => useCrudTable({ endpoint: '/users' }));

        expect(table.state.value).toEqual({
            page: 3,
            perPage: 50,
            search: 'acme',
            sort: { field: 'created_at', order: -1 },
            filters: { status: 'active', role: ['admin'] },
        });
    });

    it('keeps the whole state when one filter changes', () => {
        page.url = '/users?page=3&search=acme&filter[status]=active';

        const { result: table } = renderComposable(() => useCrudTable({ endpoint: '/users' }));

        table.setFilters({ role: ['admin'] });

        const url = lastUrl();

        expect(url.searchParams.get('filter[status]')).toBe('active');
        expect(url.searchParams.get('filter[role][]')).toBe('admin');
        expect(url.searchParams.get('search')).toBe('acme');
        // A filter change always returns to the first page.
        expect(url.searchParams.has('page')).toBe(false);
        expect(lastOptions().preserveState).toBe(true);
    });

    it('composes two commits made before the server responds', () => {
        const { result: table } = renderComposable(() => useCrudTable({ endpoint: '/users' }));

        table.setFilters({ status: 'active' });
        table.setSearch('acme');

        const url = lastUrl();

        expect(url.searchParams.get('filter[status]')).toBe('active');
        expect(url.searchParams.get('search')).toBe('acme');
        expect(url.searchParams.has('page')).toBe(false);
    });

    it('cancels a background table reload before committing a newer URL', () => {
        const { result: table } = renderComposable(() => useCrudTable({ endpoint: '/users' }));

        table.setFilter('status', 'active');

        expect(cancelPendingReload).toHaveBeenCalledWith('/users');
        expect(visit).toHaveBeenCalledTimes(1);
    });

    it('tracks only the visits it started and clears pending on finish', () => {
        const { result: table } = renderComposable(() => useCrudTable({ endpoint: '/users' }));

        expect(table.pending.value).toBe(false);

        table.setFilters({ status: 'active' });

        expect(table.pending.value).toBe(true);

        lastOptions().onFinish?.();

        expect(table.pending.value).toBe(false);
    });

    it('times out a stalled table visit and surfaces an actionable error', () => {
        vi.useFakeTimers();

        const { result: table } = renderComposable(() => useCrudTable({ endpoint: '/users' }));

        table.setFilters({ status: 'active' });

        const options = lastOptions();
        const cancel = vi.fn<() => void>(() => options.onCancel?.());

        options.onCancelToken?.({ cancel });
        vi.advanceTimersByTime(30_000);

        expect(cancel).toHaveBeenCalledTimes(1);
        expect(table.error.value).toContain('taking too long');

        options.onFinish?.();

        expect(table.pending.value).toBe(false);
    });

    it('removes a filter when its value is blank', () => {
        page.url = '/users?filter[status]=active';

        const { result: table } = renderComposable(() => useCrudTable({ endpoint: '/users' }));

        table.setFilter('status', '');

        expect(lastUrl().searchParams.has('filter[status]')).toBe(false);
    });

    it('writes the search with replace so history has one entry, not one per keystroke', () => {
        const { result: table } = renderComposable(() => useCrudTable({ endpoint: '/users' }));

        table.setSearch('  acme  ');

        expect(lastUrl().searchParams.get('search')).toBe('acme');
        expect(lastOptions().replace).toBe(true);
        expect(lastOptions().preserveState).toBe(true);
    });

    it('does not visit when the trimmed search is unchanged', () => {
        page.url = '/users?search=acme';

        const { result: table } = renderComposable(() => useCrudTable({ endpoint: '/users' }));

        table.setSearch(' acme ');

        expect(visit).not.toHaveBeenCalled();
    });

    it('maps a sort to the Spatie minus prefix and returns to page 1', () => {
        page.url = '/users?page=4';

        const { result: table } = renderComposable(() => useCrudTable({ endpoint: '/users' }));

        table.setSort({ field: 'name', order: -1 });

        expect(lastUrl().searchParams.get('sort')).toBe('-name');
        expect(lastUrl().searchParams.has('page')).toBe(false);
    });

    it('maps the kit sort shape back to order -1/1', () => {
        page.url = '/users?sort=-created_at';

        const { result: table } = renderComposable(() => useCrudTable({ endpoint: '/users' }));

        expect(table.kitProps.value.sort).toEqual({ field: 'created_at', direction: 'desc' });

        table.kitProps.value['onUpdate:sort']({ field: 'name', direction: 'asc' });

        expect(lastUrl().searchParams.get('sort')).toBe('name');
    });

    it('clamps the page size and starts again at page 1', () => {
        page.url = '/users?page=5';

        const { result: table } = renderComposable(() => useCrudTable({ endpoint: '/users' }));

        table.setPerPage(500);

        expect(lastUrl().searchParams.get('per_page')).toBe('100');
        expect(lastUrl().searchParams.has('page')).toBe(false);
    });

    it('clears search and filters on reset, keeping order and page size', () => {
        page.url = '/users?page=2&per_page=50&sort=-email&search=acme&filter[status]=active';

        const { result: table } = renderComposable(() => useCrudTable({ endpoint: '/users' }));

        table.reset();

        expect(visit.mock.calls.at(-1)?.[0]).toBe('/users?per_page=50&sort=-email');
        expect(lastOptions().replace).toBe(true);
    });

    it('builds the export URL from the same state without pagination', () => {
        page.url = '/users?page=3&per_page=50&search=acme&filter[status]=active';

        const { result: table } = renderComposable(() => useCrudTable({ endpoint: '/users' }));

        const url = new URL(table.exportUrl('csv'), 'http://localhost');

        expect(url.pathname).toBe('/users/export/csv');
        expect(url.searchParams.get('search')).toBe('acme');
        expect(url.searchParams.get('filter[status]')).toBe('active');
        expect(url.searchParams.has('per_page')).toBe(false);
        expect(url.searchParams.has('page')).toBe(false);
    });

    it('applies a saved view and always starts at page 1', () => {
        const { result: table } = renderComposable(() => useCrudTable({ endpoint: '/users' }));

        table.apply({
            search: 'boiler',
            perPage: 50,
            sort: { field: 'name', order: 1 },
            filters: { status: 'active' },
        });

        const url = lastUrl();

        expect(url.searchParams.get('search')).toBe('boiler');
        expect(url.searchParams.get('per_page')).toBe('50');
        expect(url.searchParams.get('sort')).toBe('name');
        expect(url.searchParams.get('filter[status]')).toBe('active');
        expect(url.searchParams.has('page')).toBe(false);
    });

    it('counts active filters and a non-empty search', () => {
        page.url = '/users?search=acme&filter[status]=active&filter[role][]=admin&filter[empty]=';

        const { result: table } = renderComposable(() => useCrudTable({ endpoint: '/users' }));

        expect(table.activeFilterCount.value).toBe(2);
        expect(table.hasActiveFilters.value).toBe(true);
    });
});

describe('useBulkActions', () => {
    const rows = [{ uuid: 'a' }, { uuid: 'b' }];

    it('posts the selected ids and reloads only the table props', async () => {
        const { result: table } = renderComposable(() =>
            useBulkActions({ deleteUrl: '/users/bulk-delete' }),
        );

        table.deleteRows(rows);

        await flushPromises();
        expect(reloadCurrentPage).toHaveBeenCalledTimes(1);

        expect(requestJson).toHaveBeenCalledWith('/users/bulk-delete', {
            method: 'POST',
            body: { uuids: ['a', 'b'] },
        });
        expect(reloadCurrentPage.mock.calls[0][0]).toEqual({
            only: ['rows', 'total', 'currentPage', 'perPage', 'filters'],
        });
    });

    it('surfaces the error and clears processing', async () => {
        requestJson.mockRejectedValueOnce(new Error('Network is down'));

        const { result: table } = renderComposable(() =>
            useBulkActions({ restoreUrl: '/users/bulk-restore' }),
        );

        table.restoreRows([{ uuid: 'a' }]);

        await flushPromises();
        expect(table.error.value).toBe(
            'The bulk action could not be confirmed. Check the list before trying again.',
        );
        expect(reloadCurrentPage).toHaveBeenCalled();
        expect(table.processing.value).toBe(false);
    });

    it('ignores a second write while the first is in flight', async () => {
        const { result: table } = renderComposable(() =>
            useBulkActions({ deleteUrl: '/users/bulk-delete' }),
        );

        table.deleteRows(rows);
        table.deleteRows(rows);
        await flushPromises();

        expect(requestJson).toHaveBeenCalledTimes(1);
    });

    it('does nothing without a URL or a selection', async () => {
        const { result: table } = renderComposable(() => useBulkActions({}));

        table.deleteRows([{ uuid: 'a' }]);
        table.restoreRows([]);

        await Promise.resolve();

        expect(requestJson).not.toHaveBeenCalled();
    });
});
