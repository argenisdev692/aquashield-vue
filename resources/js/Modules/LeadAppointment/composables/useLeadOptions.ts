/**
 * Lead options for the appointment picker.
 *
 * A lead list can be long, so the server owns the search and Pinia Colada owns
 * the small result set. The term is the cache key: an answer for an earlier
 * keystroke cannot overwrite the list for the current one.
 */
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { defineQueryOptions, useQuery } from '@pinia/colada';
import { requestJson } from '@/lib/http';
import { LEAD_APPOINTMENT_KEY } from './queryKeys';

export type LeadOption = Pick<
    Modules.LeadAppointment.Application.Dtos.LeadListItemData,
    'uuid' | 'full_name' | 'phone' | 'city' | 'state' | 'region'
>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null;

const isLeadOption = (value: unknown): value is LeadOption =>
    isRecord(value) &&
    typeof value.uuid === 'string' &&
    typeof value.full_name === 'string' &&
    (value.phone === null || typeof value.phone === 'string') &&
    (value.city === null || typeof value.city === 'string') &&
    (value.state === null || typeof value.state === 'string') &&
    (value.region === null || typeof value.region === 'string');

export const leadOptionsQuery = defineQueryOptions((term: string) => ({
    key: [LEAD_APPOINTMENT_KEY, 'lead-options', term],
    query: async ({ signal }): Promise<LeadOption[]> => {
        const params = new URLSearchParams({ per_page: '15', sort: '-created_at' });

        if (term !== '') {
            params.set('search', term);
        }

        const payload = await requestJson(`/leads?${params.toString()}`, { signal });

        if (!isRecord(payload) || !Array.isArray(payload.rows)) {
            throw new Error('The lead search returned an unexpected payload.');
        }

        const rows: unknown[] = payload.rows;

        if (!rows.every(isLeadOption)) {
            throw new Error('The lead search returned a row this client cannot read.');
        }

        return rows;
    },
    staleTime: 30_000,
    gcTime: 300_000,
    placeholderData: (previous: LeadOption[] | undefined) => previous,
}));

export function useLeadOptions(
    term: MaybeRefOrGetter<string>,
    enabled: MaybeRefOrGetter<boolean> = true,
) {
    const query = useQuery(() => ({
        ...leadOptionsQuery(toValue(term).trim()),
        enabled: toValue(enabled),
    }));

    return {
        leads: computed(() => query.data.value ?? []),
        isPending: computed(() => query.state.value.status === 'pending'),
        isFetching: computed(() => query.asyncStatus.value === 'loading'),
        isError: computed(() => query.state.value.status === 'error'),
    };
}
