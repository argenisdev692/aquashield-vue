/**
 * The server-side search behind the invoice's claim picker. The term is part of
 * the cache key, so an answer for an earlier keystroke cannot replace a newer one.
 */
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { useQuery } from '@pinia/colada';
import { searchInvoiceClaims } from './invoiceRequests';

type Option = Shared.Application.DTOs.SelectOptionData;

export function useInvoiceClaimSearch(term: MaybeRefOrGetter<string>) {
    const query = useQuery(() => {
        const wanted = toValue(term).trim();

        return {
            key: ['invoices', 'options', 'claims', wanted],
            query: ({ signal }: { signal: AbortSignal }) => searchInvoiceClaims(wanted, signal),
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
