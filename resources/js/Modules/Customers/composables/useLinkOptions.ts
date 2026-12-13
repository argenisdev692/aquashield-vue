/**
 * The search of a link dialog. The server owns it; the URL and the term are the
 * cache key, so an answer for an earlier keystroke cannot replace a newer one.
 * Nothing is kept once the dialog closes: a link changes what may be offered.
 */
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { defineQueryOptions, useQuery } from '@pinia/colada';
import { requestJson } from '@/lib/http';

export type LinkOption = Modules.Customers.Data.LinkOptionData;

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null;

const isLinkOption = (value: unknown): value is LinkOption =>
    isRecord(value) &&
    typeof value.uuid === 'string' &&
    typeof value.label === 'string' &&
    (value.detail === null || typeof value.detail === 'string');

export const linkOptionsQuery = defineQueryOptions((search: { url: string; term: string }) => ({
    key: ['customers', 'link-options', search.url, search.term],
    query: async ({ signal }): Promise<LinkOption[]> => {
        const query =
            search.term === '' ? '' : `?${new URLSearchParams({ search: search.term }).toString()}`;
        const payload = await requestJson(`${search.url}${query}`, { signal });

        if (!isRecord(payload) || !Array.isArray(payload.options)) {
            throw new Error('The search returned an unexpected payload.');
        }

        const options: unknown[] = payload.options;

        if (!options.every(isLinkOption)) {
            throw new Error('The search returned an option this client cannot read.');
        }

        return options;
    },
    staleTime: 0,
    gcTime: 0,
    placeholderData: (previous: LinkOption[] | undefined) => previous,
}));

export function useLinkOptions(url: MaybeRefOrGetter<string>, term: MaybeRefOrGetter<string>) {
    const query = useQuery(() =>
        linkOptionsQuery({ url: toValue(url), term: toValue(term).trim() }),
    );

    return {
        options: computed(() => query.data.value ?? []),
        isPending: computed(() => query.state.value.status === 'pending'),
        isError: computed(() => query.state.value.status === 'error'),
    };
}
