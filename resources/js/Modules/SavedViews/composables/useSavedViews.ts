/**
 * Saved views — the client boundary for the server-side collection.
 *
 * A view follows the account, not the browser. Pinia Colada owns this small
 * collection because it outlives a table visit.
 */
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { defineQueryOptions, useMutation, useQuery, useQueryCache } from '@pinia/colada';
import { requestJson } from '@/lib/http';
import type { TableFilters, TableState } from '@/lib/table';

export type SavedView = App.Data.SavedViewData;

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null;

const isFilterMap = (value: unknown): value is Record<string, string | string[]> =>
    isRecord(value) &&
    Object.values(value).every(
        (item) =>
            typeof item === 'string' ||
            (Array.isArray(item) && item.every((entry) => typeof entry === 'string')),
    );

const isSavedView = (value: unknown): value is SavedView =>
    isRecord(value) &&
    typeof value.uuid === 'string' &&
    typeof value.resource === 'string' &&
    typeof value.name === 'string' &&
    (value.search === null || typeof value.search === 'string') &&
    (value.sort_field === null || typeof value.sort_field === 'string') &&
    typeof value.sort_order === 'number' &&
    typeof value.per_page === 'number' &&
    isFilterMap(value.filters);

/** Filter values are stored as text (or a list of text); numbers are coerced. */
const serializeFilters = (filters: TableFilters): Record<string, string | string[]> => {
    const serialized: Record<string, string | string[]> = {};

    for (const [key, value] of Object.entries(filters)) {
        if (typeof value === 'string') {
            if (value !== '') {
                serialized[key] = value;
            }

            continue;
        }

        if (typeof value === 'number') {
            serialized[key] = String(value);

            continue;
        }

        /*
         * `false` is an inactive toggle under `isBlankFilter`, so it stays out
         * of the saved payload. A real `true` must survive the round-trip; the
         * table convention for a boolean filter is the string `'1'`/`'0'`.
         */
        if (typeof value === 'boolean') {
            if (value) {
                serialized[key] = '1';
            }

            continue;
        }

        if (Array.isArray(value) && value.length > 0) {
            serialized[key] = value.map(String);
        }
    }

    return serialized;
};

export const savedViewsQuery = defineQueryOptions((resource: string) => ({
    key: ['saved-views', resource],
    query: async ({ signal }): Promise<SavedView[]> => {
        const payload = await requestJson(`/saved-views?resource=${encodeURIComponent(resource)}`, {
            signal,
        });

        // A different envelope is a contract violation: the menu owns an error
        // state and a retry, so fail into it rather than hiding views.
        if (!isRecord(payload) || !Array.isArray(payload.views)) {
            throw new Error('The saved-views endpoint returned an unexpected payload.');
        }

        const views: unknown[] = payload.views;

        if (!views.every(isSavedView)) {
            throw new Error('The saved-views endpoint returned a view this client cannot read.');
        }

        return views;
    },
    staleTime: 60_000,
    gcTime: 300_000,
}));

export function useSavedViews(resource: MaybeRefOrGetter<string>) {
    const queryCache = useQueryCache();
    const list = useQuery(() => savedViewsQuery(toValue(resource)));

    const invalidate = (): void => {
        void queryCache.invalidateQueries({ key: ['saved-views', toValue(resource)] });
    };

    const save = useMutation({
        mutation: (input: { name: string; state: TableState }) =>
            requestJson('/saved-views', {
                method: 'POST',
                body: {
                    resource: toValue(resource),
                    name: input.name,
                    query: {
                        search: input.state.search,
                        sort_field: input.state.sort?.field ?? null,
                        sort_order: input.state.sort?.order ?? 1,
                        per_page: input.state.perPage,
                        filters: serializeFilters(input.state.filters),
                    },
                },
            }),
        onSettled: invalidate,
    });

    const remove = useMutation({
        mutation: (uuid: string) =>
            requestJson(`/saved-views/${encodeURIComponent(uuid)}`, { method: 'DELETE' }),
        onSettled: invalidate,
    });

    return {
        views: computed(() => list.data.value ?? []),
        isLoading: computed(() => list.state.value.status === 'pending'),
        isError: computed(() => list.state.value.status === 'error'),
        retry: () => void list.refetch(),
        save,
        remove,
    };
}
