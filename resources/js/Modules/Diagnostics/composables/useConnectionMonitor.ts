/**
 * What the app does when the server cannot be reached.
 *
 * A failed GET visit is asked again twice (1 s, then 2 s). A write is never
 * repeated: the server may have received it before the connection dropped.
 * Queries have their own policy in `lib/query-retry.ts`.
 */
import type { ActiveVisit } from '@inertiajs/core';
import { router } from '@inertiajs/vue3';
import { useEventListener, useOnline } from '@vueuse/core';
import { computed, onScopeDispose, shallowRef, watch } from 'vue';
import { WRITE_NETWORK_FAILURE_EVENT } from '@/lib/inertia-errors';
import { flushClientErrors, reportClientError } from './clientErrors';

export type ConnectionNotice = 'write' | 'offline' | 'retrying' | 'load' | 'chunk';

const RETRY_DELAYS_MS = [1_000, 2_000];

export function useConnectionMonitor() {
    const online = useOnline();
    const problem = shallowRef<'write' | 'retrying' | 'load' | null>(null);
    /* A missing chunk stays missing: only a reload or a dismissal clears it. */
    const chunkFailed = shallowRef(false);

    let failed: ActiveVisit | null = null;
    let attempts = 0;
    let timer: number | undefined;
    /* `networkError` names no visit; the `finish` that follows it does. */
    let pending: { error: unknown } | null = null;

    const clearTimer = (): void => {
        window.clearTimeout(timer);
        timer = undefined;
    };

    const forget = (): void => {
        clearTimer();
        failed = null;
        attempts = 0;
        problem.value = null;
    };

    const retry = (): void => {
        const visit = failed;

        if (visit === null) {
            return;
        }

        clearTimer();
        router.visit(visit.url, {
            method: 'get',
            only: visit.only,
            except: visit.except,
            preserveState: visit.preserveState,
            preserveScroll: visit.preserveScroll,
            replace: visit.replace,
            async: visit.async,
        });
    };

    const handleFailure = (visit: ActiveVisit, error: unknown): void => {
        reportClientError('network', error, `visit ${visit.method}`);

        if (visit.method !== 'get') {
            forget();
            problem.value = 'write';

            return;
        }

        attempts = failed?.url.href === visit.url.href ? attempts : 0;
        failed = visit;
        clearTimer();

        const delay = RETRY_DELAYS_MS[attempts];

        if (delay === undefined || !online.value) {
            problem.value = 'load';

            return;
        }

        attempts += 1;
        problem.value = 'retrying';
        timer = window.setTimeout(retry, delay);
    };

    const stopListening = [
        router.on('networkError', (event) => {
            // Handled here; left alone it would also become a rejected promise.
            event.preventDefault();
            console.error('[inertia] network error', event.detail.error.name);
            pending = { error: event.detail.error };
        }),
        router.on('start', (event) => {
            // The user moved on: a late retry must not pull them somewhere else.
            if (!event.detail.visit.async) {
                clearTimer();
                problem.value = null;
            }
        }),
        router.on('finish', (event) => {
            const { visit } = event.detail;

            if (pending !== null) {
                const { error } = pending;
                pending = null;
                handleFailure(visit, error);
            } else if (visit.completed && visit.url.href === failed?.url.href) {
                forget();
            }
        }),
        router.on('success', () => flushClientErrors()),
    ];

    useEventListener(window, WRITE_NETWORK_FAILURE_EVENT, (event: Event) => {
        reportClientError('network', (event as CustomEvent<unknown>).detail, 'visit write');
    });

    /* No automatic reload: it would discard whatever the user was typing. */
    useEventListener(window, 'vite:preloadError', () => {
        chunkFailed.value = true;
    });

    watch(online, (connected) => {
        if (connected) {
            flushClientErrors();
        }
    });

    onScopeDispose(() => {
        clearTimer();

        for (const stop of stopListening) {
            stop();
        }
    });

    const notice = computed<ConnectionNotice | null>(() => {
        if (problem.value === 'write') {
            return 'write';
        }

        if (!online.value) {
            return 'offline';
        }

        return chunkFailed.value ? 'chunk' : problem.value;
    });

    const dismiss = (): void => {
        chunkFailed.value = false;
        forget();
    };

    return { notice, retry, dismiss };
}
