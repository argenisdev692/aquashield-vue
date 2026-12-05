/**
 * The Studio's status poll. The page owns the full payload; this reads only the
 * lightweight status endpoint, and the page reloads when it changes. Polling
 * follows the endpoint, not a page prop: queued work changes the campaign inside
 * the worker, after the request that queued it already redirected.
 */
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { useQuery, useQueryCache } from '@pinia/colada';
import { useDocumentVisibility } from '@vueuse/core';
import { requestJson } from '@/lib/http';
import { shouldStopPolling } from '@/lib/query-retry';
import type { CampaignStatus } from '../types';

export type CampaignStatusSnapshot = {
    status: CampaignStatus;
    qualityWarning: boolean;
};

/* A worker is running, or about to start, for these statuses. */
const IN_FLIGHT_STATUSES: ReadonlySet<CampaignStatus> = new Set([
    'script_generating',
    'assets_generating',
    'video_generation_pending',
    'video_generating',
    'assembly_pending',
    'assembling',
]);

export const CAMPAIGN_STATUS_ACTIVE_POLL_INTERVAL_MS = 5_000;
export const CAMPAIGN_STATUS_POLL_INTERVAL_MS = 15_000;

/**
 * A slow heartbeat notices work started elsewhere. A refusal stops it: an
 * expired session or a 429 must not be retried forever.
 */
export const campaignStatusPollInterval = (
    status: CampaignStatus,
    refused: boolean,
): number | false => {
    if (refused) {
        return false;
    }

    return IN_FLIGHT_STATUSES.has(status)
        ? CAMPAIGN_STATUS_ACTIVE_POLL_INTERVAL_MS
        : CAMPAIGN_STATUS_POLL_INTERVAL_MS;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null;

const fetchStatus = async (uuid: string, signal: AbortSignal): Promise<CampaignStatusSnapshot> => {
    const payload = await requestJson(`/campaigns/ai/${uuid}/status`, { signal });
    const data = isRecord(payload) && 'data' in payload ? payload.data : payload;

    if (!isRecord(data) || typeof data.status !== 'string') {
        throw new Error('The campaign status payload is not readable.');
    }

    return {
        status: data.status as CampaignStatus,
        qualityWarning: data.qualityWarning === true,
    };
};

export function useCampaignStatus(
    uuid: MaybeRefOrGetter<string>,
    initialStatus: MaybeRefOrGetter<CampaignStatus>,
) {
    const visibility = useDocumentVisibility();
    const queryCache = useQueryCache();

    const query = useQuery(() => {
        const id = toValue(uuid);

        return {
            key: ['campaigns', 'status', id],
            query: ({ signal }): Promise<CampaignStatusSnapshot> => fetchStatus(id, signal),
            staleTime: 0,
            gcTime: 30_000,
            // A hidden tab does not poll.
            enabled: visibility.value === 'visible',
            autoRefetch: (state) =>
                campaignStatusPollInterval(
                    state.data?.status ?? toValue(initialStatus),
                    shouldStopPolling(state),
                ),
        };
    });

    return {
        status: computed(() => query.data.value?.status ?? toValue(initialStatus)),
        /** The last check failed, so what is on screen may be out of date. */
        failed: computed(() => query.state.value.status === 'error'),
        refresh: () =>
            void queryCache.invalidateQueries({ key: ['campaigns', 'status', toValue(uuid)] }),
    };
}
