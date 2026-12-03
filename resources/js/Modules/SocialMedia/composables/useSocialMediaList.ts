/**
 * URL-owned state for the card list. The server reads top-level filter keys, so
 * the shared table serialiser does not fit; the guarantees are the same.
 */
import { computed, readonly, shallowRef } from 'vue';
import { router, usePage } from '@inertiajs/vue3';
import { httpErrorCopy, NETWORK_ERROR_COPY } from '@/lib/inertia-errors';
import { VISIT_TIMEOUT_MS } from '@/lib/visits';
import {
    buildSocialMediaListParams,
    readSocialMediaListFilters,
    socialMediaExportFilters,
} from '../listParams';

const PATH = '/social-media';

export function useSocialMediaList() {
    const page = usePage();
    const params = computed(() => new URLSearchParams(page.url.split('?')[1] ?? ''));
    const error = shallowRef<string | null>(null);
    let latest = 0;
    /* Only the visits the user asked for: a background refresh must not lock the form. */
    const visits = shallowRef(0);
    let cancelRefresh: (() => void) | null = null;
    let refreshing = false;

    const failures = (id: number) => ({
        onHttpException: (response: { status: number }): false => {
            if (latest === id) {
                error.value = httpErrorCopy(response.status);
            }

            return false;
        },
        onNetworkError: (): false => {
            if (latest === id) {
                error.value = NETWORK_ERROR_COPY;
            }

            return false;
        },
    });

    const visit = (next: URLSearchParams): void => {
        const id = ++latest;
        error.value = null;
        let watchdog: number | null = null;
        let timedOut = false;
        const query = next.toString();
        // An older refresh must not answer after the URL it was made for is gone.
        cancelRefresh?.();

        router.visit(query === '' ? PATH : `${PATH}?${query}`, {
            preserveState: true,
            preserveScroll: true,
            ...failures(id),
            onStart: () => {
                visits.value += 1;
            },
            onCancelToken: (token) => {
                watchdog = window.setTimeout(() => {
                    timedOut = true;
                    token.cancel();
                }, VISIT_TIMEOUT_MS);
            },
            onCancel: () => {
                if (timedOut && latest === id) {
                    error.value =
                        'The request is taking too long. Check your connection and try again.';
                }
            },
            onError: (errors) => {
                if (latest === id) {
                    error.value = Object.values(errors)[0] ?? 'The table could not be updated.';
                }
            },
            onFinish: () => {
                if (watchdog !== null) {
                    window.clearTimeout(watchdog);
                }

                visits.value = Math.max(0, visits.value - 1);
            },
        });
    };

    return {
        filters: computed(() => readSocialMediaListFilters(params.value)),
        exportFilters: computed(() => socialMediaExportFilters(params.value)),
        pending: computed(() => visits.value > 0),
        error: readonly(error),
        applyFilters: (values: {
            search: string;
            status: string;
            dateFrom: string;
            dateTo: string;
        }) => visit(buildSocialMediaListParams(params.value, { ...values, resetPage: true })),
        clearFilters: () => visit(buildSocialMediaListParams(params.value, { clearFilters: true })),
        setPage: (next: number) => visit(buildSocialMediaListParams(params.value, { page: next })),
        refresh: (): void => {
            if (refreshing || visits.value > 0) {
                return;
            }

            const id = ++latest;
            error.value = null;
            router.reload({
                only: ['content'],
                ...failures(id),
                onStart: () => {
                    refreshing = true;
                },
                onCancelToken: (token) => {
                    cancelRefresh = token.cancel;
                },
                onFinish: () => {
                    refreshing = false;
                    cancelRefresh = null;
                },
            });
        },
    };
}
