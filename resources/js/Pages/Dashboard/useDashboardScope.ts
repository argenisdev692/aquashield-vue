/**
 * The dashboard's URL scope: period + region/source filters.
 *
 * A scope change is an Inertia visit, so the URL updates only after the
 * response. Reading the current URL for every commit loses a change made while
 * the previous visit is still in flight. `desired` is the view of what the next
 * response should contain; `useCrudTable` uses the same pattern for lists.
 */
import { computed, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue';
import { isBlankFilter, parseTableParams, type TableFilters } from '@/lib/table';

export const DEFAULT_RANGE = 'last_30_days';

export interface ScopeVisitOptions {
    onFinish: () => void;
    onCancel: () => void;
}

export type ScopeVisit = (url: string, options: ScopeVisitOptions) => void;

interface ScopeSnapshot {
    range: string;
    filters: TableFilters;
}

export const mergeScopeFilters = (base: TableFilters, patch: TableFilters): TableFilters => {
    const filters: TableFilters = { ...base };

    for (const [key, value] of Object.entries(patch)) {
        if (isBlankFilter(value)) {
            delete filters[key];

            continue;
        }

        filters[key] = value;
    }

    return filters;
};

/** Period + scope filters are the dashboard URL; everything else is local. */
export const dashboardUrl = (range: string, filters: TableFilters): string => {
    const params = new URLSearchParams();

    if (range !== DEFAULT_RANGE) {
        params.set('range', range);
    }

    for (const [key, value] of Object.entries(filters)) {
        if (!isBlankFilter(value)) {
            params.set(`filter[${key}]`, String(value));
        }
    }

    const query = params.toString();

    return query === '' ? '/dashboard' : `/dashboard?${query}`;
};

export function useDashboardScope({
    url,
    range,
    visit,
}: {
    url: MaybeRefOrGetter<string>;
    range: MaybeRefOrGetter<string>;
    visit: ScopeVisit;
}) {
    const urlFilters = computed(() => parseTableParams(toValue(url)).filters);
    const desired = shallowRef<ScopeSnapshot | null>(null);
    let pendingCount = 0;

    /*
     * Back/forward (or another component's visit) replaces the URL without
     * passing through `settle`. Drop a leftover snapshot only when no visit
     * this composable started is still in flight.
     */
    watch(
        () => toValue(url),
        () => {
            if (pendingCount === 0) {
                desired.value = null;
            }
        },
    );

    const commit = (nextRange: string, patch: TableFilters): void => {
        const next: ScopeSnapshot = {
            range: nextRange,
            filters: mergeScopeFilters(desired.value?.filters ?? urlFilters.value, patch),
        };

        desired.value = next;
        pendingCount += 1;

        let settled = false;

        const settle = (): void => {
            if (settled) {
                return;
            }

            settled = true;
            pendingCount = Math.max(0, pendingCount - 1);

            if (pendingCount === 0) {
                desired.value = null;
            }
        };

        visit(dashboardUrl(next.range, next.filters), { onFinish: settle, onCancel: settle });
    };

    return {
        filters: computed(() => desired.value?.filters ?? urlFilters.value),
        /** The period shown by the select: the pending choice while a visit runs. */
        range: computed(() => desired.value?.range ?? toValue(range)),
        pending: computed(() => desired.value !== null),
        commit,
    };
}
