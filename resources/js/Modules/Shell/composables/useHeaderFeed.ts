/**
 * A polled "what is waiting" feed for the app shell. The shell outlives page
 * visits, so this is server state owned by Pinia Colada rather than a prop.
 * The polling policy lives here once; each module owns its key and endpoint.
 */
import { computed, type ComputedRef } from 'vue';
import { usePage } from '@inertiajs/vue3';
import { useQuery } from '@pinia/colada';
import { useDocumentVisibility } from '@vueuse/core';
import { requestJson } from '@/lib/http';
import { shouldStopPolling } from '@/lib/query-retry';

export const HEADER_FEED_POLL_INTERVAL_MS = 60_000;

export interface HeaderFeed<TItem> {
    count: number;
    latest: TItem[];
}

export interface HeaderFeedOptions {
    key: string[];
    url: string;
    /** Without it nothing is requested and the feed reads empty. */
    permission: string;
}

interface FeedQueryOptions<TItem> extends HeaderFeedOptions {
    /** Narrows one row of the payload; a row it rejects fails the whole read. */
    isItem: (value: unknown) => value is TItem;
}

const isFeed = (value: unknown): value is HeaderFeed<unknown> =>
    typeof value === 'object' &&
    value !== null &&
    'count' in value &&
    typeof value.count === 'number' &&
    'latest' in value &&
    Array.isArray(value.latest);

export function useHeaderFeed<TItem>({ key, url, permission, isItem }: FeedQueryOptions<TItem>): {
    allowed: ComputedRef<boolean>;
    count: ComputedRef<number>;
    latest: ComputedRef<TItem[]>;
} {
    const page = usePage();
    const visibility = useDocumentVisibility();
    const allowed = computed(() => (page.props.authPermissions ?? []).includes(permission));

    const query = useQuery(() => ({
        key,
        query: async ({ signal }): Promise<HeaderFeed<TItem>> => {
            const payload = await requestJson(url, { signal });

            if (!isFeed(payload) || !payload.latest.every(isItem)) {
                throw new Error('The header feed payload is not readable.');
            }

            return { count: payload.count, latest: payload.latest };
        },
        staleTime: 30_000,
        gcTime: 300_000,
        // A hidden tab does not poll.
        enabled: allowed.value && visibility.value === 'visible',
        // A refusal (session, permission, throttle) would only repeat itself.
        autoRefetch: (state) => (shouldStopPolling(state) ? false : HEADER_FEED_POLL_INTERVAL_MS),
    }));

    return {
        allowed,
        count: computed(() => (allowed.value ? (query.data.value?.count ?? 0) : 0)),
        latest: computed(() => (allowed.value ? (query.data.value?.latest ?? []) : [])),
    };
}
