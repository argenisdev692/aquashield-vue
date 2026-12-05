/**
 * What the browser forgets when a session ends. Its own module, with no other
 * imports, because the app entry needs it and must not pull in `lib/auth`
 * (and with it the password schema's validator).
 */
import type { Page } from '@inertiajs/core';
import { router } from '@inertiajs/vue3';

/** Only what teardown calls, so `lib/` does not depend on the query library. */
interface QueryCache<Entry> {
    cancelQueries(): unknown;
    getEntries(): Entry[];
    remove(entry: Entry): void;
}

/**
 * Drops everything this tab holds about the signed-in actor: the query cache
 * and the SocialMedia wizard state, which names a staff member's content and
 * would otherwise survive in `sessionStorage` on a shared browser.
 */
export function clearClientState<Entry>(queryCache: QueryCache<Entry>): void {
    queryCache.cancelQueries();

    for (const entry of queryCache.getEntries()) {
        queryCache.remove(entry);
    }

    for (let index = window.sessionStorage.length - 1; index >= 0; index -= 1) {
        const key = window.sessionStorage.key(index);

        if (key !== null && key.startsWith('social-media:')) {
            window.sessionStorage.removeItem(key);
        }
    }
}

/**
 * The server can end a session without `useLogout` running (idle expiry,
 * suspension, password change). A guest page therefore tears down too.
 */
export function installSignedOutCleanup<Entry>(
    queryCache: QueryCache<Entry>,
    initialPage: Page,
): void {
    const clearForGuest = (page: Page): void => {
        if (page.props.user === null) {
            clearClientState(queryCache);
        }
    };

    clearForGuest(initialPage);
    router.on('navigate', (event) => clearForGuest(event.detail.page));
}
