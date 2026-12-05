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

const headingOf = (main: HTMLElement): void => {
    const target = main.querySelector<HTMLElement>('h1') ?? main;
    target.setAttribute('tabindex', '-1');
    // Inertia owns the scroll position.
    target.focus({ preventScroll: true });
};

/**
 * A delete or restore removes the control that started it, which leaves focus on
 * `<body>` and a keyboard or screen-reader user at the top of the document
 * (WCAG 2.4.3). Focus the page heading then, and only then: it waits its turn so
 * a dialog or a form that places focus itself always wins.
 */
export function focusPageIfLost(): void {
    // Two turns: Reka restores a closing dialog's focus in the first.
    window.setTimeout(() => {
        window.setTimeout(() => {
            const active = document.activeElement;
            const main = document.getElementById('main');

            if (main === null || (active !== null && active !== document.body)) {
                return;
            }

            headingOf(main);
        });
    });
}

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

        headingOf(main);
    };

    // A write that stays on the page can take the focused row with it.
    onScopeDispose(
        router.on('finish', (event) => {
            if (event.detail.visit.method !== 'get') {
                focusPageIfLost();
            }
        }),
    );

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
