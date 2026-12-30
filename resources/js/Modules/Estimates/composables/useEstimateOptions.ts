/**
 * The server-side searches behind the estimate form's pickers. The term is part
 * of the cache key, so an answer for an earlier keystroke cannot replace a newer one.
 */
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { useQuery } from '@pinia/colada';
import { searchEstimateClaims, searchEstimateProducts } from './estimateRequests';

function useOptionSearch<T>(
    type: 'claims' | 'products',
    search: (term: string, signal: AbortSignal) => Promise<T[]>,
    term: MaybeRefOrGetter<string>,
) {
    const query = useQuery(() => {
        const wanted = toValue(term).trim();

        return {
            key: ['estimates', 'options', type, wanted],
            query: ({ signal }: { signal: AbortSignal }) => search(wanted, signal),
            staleTime: 0,
            gcTime: 0,
            placeholderData: (previous: T[] | undefined) => previous,
        };
    });

    return {
        options: computed<T[]>(() => query.data.value ?? []),
        /* Also true while the previous results stand in for the next ones. */
        searching: computed(() => query.asyncStatus.value === 'loading'),
        failed: computed(() => query.state.value.status === 'error'),
        retry: (): void => void query.refetch(),
    };
}

export const useEstimateClaimSearch = (term: MaybeRefOrGetter<string>) =>
    useOptionSearch('claims', searchEstimateClaims, term);

export const useEstimateProductSearch = (term: MaybeRefOrGetter<string>) =>
    useOptionSearch('products', searchEstimateProducts, term);
