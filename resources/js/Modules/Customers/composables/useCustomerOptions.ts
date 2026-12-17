/**
 * The search of the customer picker. The server owns it and decides what a
 * label may show; the term is the cache key, so an answer for an earlier
 * keystroke cannot replace a newer one. Nothing is kept once the picker closes.
 */
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { defineQueryOptions, useQuery } from '@pinia/colada';
import { requestJson } from '@/lib/http';
import { isCustomerOption, type CustomerOption } from '../signers';

/** The server cuts the term at 150 characters. */
const SEARCH_MAX = 150;

export const customerOptionsQuery = defineQueryOptions((term: string) => ({
    key: ['customers', 'options', term],
    query: async ({ signal }): Promise<CustomerOption[]> => {
        const query = term === '' ? '' : `?${new URLSearchParams({ search: term }).toString()}`;
        const payload = await requestJson(`/customers/options${query}`, { signal });

        if (!Array.isArray(payload) || !payload.every(isCustomerOption)) {
            throw new Error('The customer search returned an unexpected payload.');
        }

        return payload;
    },
    staleTime: 0,
    gcTime: 0,
    placeholderData: (previous: CustomerOption[] | undefined) => previous,
}));

export function useCustomerOptions(term: MaybeRefOrGetter<string>) {
    const query = useQuery(() => customerOptionsQuery(toValue(term).trim().slice(0, SEARCH_MAX)));

    return {
        options: computed(() => query.data.value ?? []),
        /* Also true while the previous results stand in for the next ones. */
        isSearching: computed(() => query.asyncStatus.value === 'loading'),
        isError: computed(() => query.state.value.status === 'error'),
        retry: (): void => void query.refetch(),
    };
}
