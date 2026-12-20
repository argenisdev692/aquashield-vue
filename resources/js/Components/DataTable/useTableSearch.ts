/**
 * The search box is local while the query is a page visit.
 *
 * Without this boundary every keystroke called `router.visit`, cancelling the
 * previous one and flickering the table. `sent` is the last value pushed to the
 * server: it tells a server echo apart from a reset or saved view, so a late
 * prop never overwrites what is being typed.
 */
import { onWatcherCleanup, shallowRef, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue';

/** A page visit is a network round-trip; a keystroke is not. */
export const SEARCH_DEBOUNCE_MS = 300;

/** Same minimum the server-side filters assume. */
export const SEARCH_MIN_LENGTH = 2;

export function useTableSearch(
    search: MaybeRefOrGetter<string>,
    commit: (value: string) => void,
): Ref<string> {
    const draft = shallowRef(toValue(search));
    let sent = toValue(search);

    watch(
        () => toValue(search),
        (value) => {
            // The echo arrives trimmed; taking it would eat the space being typed.
            if (value.trim() !== sent.trim()) {
                sent = value;
                draft.value = value;
            }
        },
    );

    watch(draft, (value) => {
        const next = value.trim();

        if (next === sent.trim()) {
            return;
        }

        const tooShort = next.length > 0 && next.length < SEARCH_MIN_LENGTH;

        // One character is never sent; if a longer search is committed, clear
        // it so the input still describes the result set.
        if (tooShort && sent.trim() === '') {
            return;
        }

        const timer = window.setTimeout(() => {
            sent = tooShort ? '' : value;
            commit(sent);
        }, SEARCH_DEBOUNCE_MS);

        onWatcherCleanup(() => window.clearTimeout(timer));
    });

    return draft;
}
