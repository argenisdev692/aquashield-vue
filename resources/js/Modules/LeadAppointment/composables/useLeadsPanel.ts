/**
 * The dashboard's embedded leads table: a client-owned panel, not a page visit.
 *
 * `/leads` already answers JSON for the DataTable kit, so the panel reads the
 * same server-first endpoint with the same `lib/table` query contract. The
 * query string is the cache key, so a slow earlier response can never replace
 * the rows of a later page or search.
 */
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { defineQueryOptions, useQuery } from '@pinia/colada';
import { requestJson } from '@/lib/http';
import { LEAD_APPOINTMENT_KEY } from './queryKeys';

export type LeadPanelRow = Modules.LeadAppointment.Application.Dtos.LeadListItemData;

export interface LeadsPanelPage {
    rows: LeadPanelRow[];
    total: number;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null;

const isLeadRow = (value: unknown): value is LeadPanelRow =>
    isRecord(value) &&
    typeof value.uuid === 'string' &&
    typeof value.full_name === 'string' &&
    typeof value.status === 'string' &&
    typeof value.source === 'string' &&
    (value.deleted_at === null || typeof value.deleted_at === 'string');

export const leadsPanelQuery = defineQueryOptions((search: string) => ({
    key: [LEAD_APPOINTMENT_KEY, 'leads-panel', search],
    query: async ({ signal }): Promise<LeadsPanelPage> => {
        const payload = await requestJson(`/leads?${search}`, { signal });

        if (
            !isRecord(payload) ||
            !Array.isArray(payload.rows) ||
            typeof payload.total !== 'number'
        ) {
            throw new Error('The leads panel returned an unexpected payload.');
        }

        const rows: unknown[] = payload.rows;

        if (!rows.every(isLeadRow)) {
            throw new Error('The leads panel returned a row this client cannot read.');
        }

        return { rows, total: payload.total };
    },
    staleTime: 30_000,
    gcTime: 300_000,
    placeholderData: (previous: LeadsPanelPage | undefined) => previous,
}));

export function useLeadsPanel(
    params: MaybeRefOrGetter<URLSearchParams>,
    enabled: MaybeRefOrGetter<boolean> = true,
) {
    const query = useQuery(() => ({
        ...leadsPanelQuery(toValue(params).toString()),
        enabled: toValue(enabled),
    }));

    return {
        rows: computed(() => query.data.value?.rows ?? []),
        total: computed(() => query.data.value?.total ?? 0),
        isPending: computed(() => query.state.value.status === 'pending'),
        isFetching: computed(() => query.asyncStatus.value === 'loading'),
        isPlaceholderData: computed(() => query.isPlaceholderData.value),
        isError: computed(() => query.state.value.status === 'error'),
        retry: (): void => void query.refetch(),
    };
}
