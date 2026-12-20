/**
 * A short reference list (status, damage type, cause, alliance), shared by the
 * form, the overview card and the review through one cache entry.
 */
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { defineQueryOptions, useQuery } from '@pinia/colada';
import { searchClaimOptions, type ClaimOptionType } from './claimRequests';

type Option = Shared.Application.DTOs.SelectOptionData;

export const claimCatalogQuery = defineQueryOptions((type: ClaimOptionType) => ({
    key: ['claims', 'options', type],
    query: ({ signal }) => searchClaimOptions(type, '', signal),
    staleTime: 5 * 60_000,
    gcTime: 10 * 60_000,
}));

export function useClaimCatalog(type: ClaimOptionType) {
    const query = useQuery(claimCatalogQuery(type));

    return {
        options: computed<Option[]>(() => query.data.value ?? []),
        loading: computed(() => query.state.value.status === 'pending'),
        failed: computed(() => query.state.value.status === 'error'),
        retry: (): void => void query.refetch(),
    };
}

/**
 * The server-side search behind a claim picker. The term is part of the cache
 * key, so an answer for an earlier keystroke cannot replace a newer one.
 */
export function useClaimOptionSearch(type: ClaimOptionType, term: MaybeRefOrGetter<string>) {
    const query = useQuery(() => {
        const search = toValue(term).trim();

        return {
            key: ['claims', 'options', type, 'search', search],
            query: ({ signal }: { signal: AbortSignal }) =>
                searchClaimOptions(type, search, signal),
            staleTime: 0,
            gcTime: 0,
            placeholderData: (previous: Option[] | undefined) => previous,
        };
    });

    return {
        options: computed<Option[]>(() => query.data.value ?? []),
        /* Also true while the previous results stand in for the next ones. */
        searching: computed(() => query.asyncStatus.value === 'loading'),
        failed: computed(() => query.state.value.status === 'error'),
        retry: (): void => void query.refetch(),
    };
}
