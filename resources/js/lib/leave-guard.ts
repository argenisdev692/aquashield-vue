/**
 * Guard an Inertia page visit while a form has unsaved changes.
 *
 * `useUnsavedChangesWarning` covers tab close and reload (`beforeunload`); the
 * common loss path in this app is an in-app visit (Cancel, the sidebar, a
 * `router.visit`). Inertia's global `before` event is cancelable, so the page
 * can ask before leaving. Form submissions are deliberately not guarded: the
 * POST/PUT is the save, not a navigation away from it.
 *
 * Browser Back/Forward is a history event rather than a visit; Inertia restores
 * the cached page and `before` does not fire. That path is outside this guard.
 */
import {
    onScopeDispose,
    readonly,
    shallowRef,
    toValue,
    type MaybeRefOrGetter,
    type Ref,
} from 'vue';
import { router } from '@inertiajs/vue3';

export interface NavigationGuard {
    /** The URL a dirty form is trying to leave for, or null. */
    pendingUrl: Readonly<Ref<string | null>>;
    confirmLeave: () => void;
    cancelLeave: () => void;
}

interface BeforeEventDetail {
    visit?: {
        url: URL;
        method?: string;
        prefetch?: boolean;
    };
}

export function useNavigationGuard(isDirty: MaybeRefOrGetter<boolean>): NavigationGuard {
    const pendingUrl = shallowRef<string | null>(null);
    let allowNext = false;

    const stop = router.on('before', (event) => {
        const visit = (event as CustomEvent<BeforeEventDetail>).detail?.visit;

        // A prefetch warms a page; it is not a navigation away from this form.
        if (visit === undefined || visit.prefetch === true) {
            return;
        }

        if (allowNext) {
            allowNext = false;

            return;
        }

        if (!toValue(isDirty) || (visit.method ?? 'get').toUpperCase() !== 'GET') {
            return;
        }

        /*
         * A partial reload (`router.reload({ only: ... })`) targets the current
         * page and never discards the form. It must not open the discard dialog
         * after a 2FA/passkey mutation.
         */
        const target = new URL(String(visit.url), window.location.origin);
        const current = new URL(window.location.href);

        if (target.pathname === current.pathname && target.search === current.search) {
            return;
        }

        event.preventDefault();
        pendingUrl.value = String(visit.url);
    });

    onScopeDispose(stop);

    const confirmLeave = (): void => {
        const target = pendingUrl.value;

        if (target === null) {
            return;
        }

        allowNext = true;
        pendingUrl.value = null;
        router.visit(target);
    };

    const cancelLeave = (): void => {
        allowNext = false;
        pendingUrl.value = null;
    };

    return { pendingUrl: readonly(pendingUrl), confirmLeave, cancelLeave };
}
