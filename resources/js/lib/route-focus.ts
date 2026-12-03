/**
 * After a client-side visit to another path, put focus where a full page load
 * would leave a reader: on the new page's heading. Without it focus stays on a
 * link that may be gone and a screen reader announces nothing.
 *
 * A change of query only (filters, sorting, pages) keeps focus where it is.
 */
import { nextTick, onScopeDispose } from 'vue';
import { router } from '@inertiajs/vue3';

/* A modal owns focus while it is open. */
const MODALS = '[data-slot="dialog-content"], [data-slot="sheet-content"], [data-session-idle]';

const pathOf = (url: string): string => url.split(/[?#]/)[0] ?? '/';

export function useRouteFocus(region: () => HTMLElement | null, url: () => string): void {
    let path = pathOf(url());

    const focusPage = (): void => {
        const main = region();

        // A field the new page focused by itself wins.
        if (main === null || main.contains(document.activeElement)) {
            return;
        }

        if (document.querySelector(MODALS) !== null) {
            return;
        }

        const target = main.querySelector<HTMLElement>('h1') ?? main;
        target.setAttribute('tabindex', '-1');
        // Inertia owns the scroll position.
        target.focus({ preventScroll: true });
    };

    onScopeDispose(
        router.on('navigate', (event) => {
            const next = pathOf(event.detail.page.url);

            if (next === path) {
                return;
            }

            path = next;
            void nextTick(focusPage);
        }),
    );
}
