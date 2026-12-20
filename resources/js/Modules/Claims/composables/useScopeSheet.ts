/**
 * The writes of the scope sheet screen and its PDF: the only network boundary
 * of that screen.
 *
 * Every change is saved as it is made. One write runs at a time, because Inertia
 * cancels a visit still in flight when another starts; a failure is reported
 * beside the section that asked for it.
 */
import {
    computed,
    onScopeDispose,
    onWatcherCleanup,
    shallowRef,
    toValue,
    watch,
    type MaybeRefOrGetter,
} from 'vue';
import { router, usePoll } from '@inertiajs/vue3';
import { shrinkPhoto } from '@/lib/image';
import { HttpRequestError, requestJson } from '@/lib/http';
import { httpErrorCopy, interruptibleWriteHandlers } from '@/lib/inertia-errors';
import { scopeSheetUrl } from '../definitions';

type WriteOptions = NonNullable<Parameters<typeof router.put>[2]>;

export function useScopeSheetWrites() {
    /** The section being written, or null. */
    const busy = shallowRef<string | null>(null);
    const failure = shallowRef<{ section: string; message: string } | null>(null);
    // Read by event handlers only: two events in one tick must not both start.
    let running = false;

    const release = (): void => {
        running = false;
        busy.value = null;
    };

    const options = (
        section: string,
        onSuccess?: () => void,
        onFinish?: () => void,
    ): WriteOptions => ({
        preserveScroll: true,
        preserveState: true,
        ...interruptibleWriteHandlers((message) => {
            failure.value = { section, message };
        }),
        onSuccess: () => onSuccess?.(),
        onFinish: () => {
            release();
            onFinish?.();
        },
    });

    const claim = (section: string): boolean => {
        if (running) {
            return false;
        }

        running = true;
        busy.value = section;
        failure.value = null;

        return true;
    };

    /** Starts a write unless one is running; `false` when it was not started. */
    const run = (
        section: string,
        send: (options: WriteOptions) => void,
        onSuccess?: () => void,
        onFinish?: () => void,
    ): boolean => {
        if (!claim(section)) {
            return false;
        }

        send(options(section, onSuccess, onFinish));

        return true;
    };

    /** Shrinks the files, then uploads them to `url`. */
    const upload = (section: string, url: string, files: readonly File[]): void => {
        if (files.length === 0 || !claim(section)) {
            return;
        }

        void Promise.all(files.map(shrinkPhoto))
            .then((photos) => {
                router.post(url, { photos }, { ...options(section), forceFormData: true });
            })
            .catch(() => {
                release();
                failure.value = { section, message: 'The photos could not be read. Try again.' };
            });
    };

    return { busy, failure, run, upload };
}

export type ScopeSheetWrites = ReturnType<typeof useScopeSheetWrites>;

const POLL_MS = 5_000;
/** A sheet with many photos prints in well under this. */
const WAIT_LIMIT_MS = 180_000;

const downloadFailure = (reason: unknown): string => {
    if (!(reason instanceof HttpRequestError)) {
        return 'The PDF could not be downloaded. Try again.';
    }

    if (reason.status === 404) {
        return 'That PDF is not available. Reload the page.';
    }

    return reason.status > 0 ? httpErrorCopy(reason.status) : reason.message;
};

/** Registering the sheet, watching for its PDF and downloading it. */
export function useScopeSheetPdf(claimUuid: string, current: MaybeRefOrGetter<boolean>) {
    const pending = shallowRef(false);
    const failure = shallowRef<string | null>(null);
    const requested = shallowRef(false);
    const expired = shallowRef(false);
    let downloading: AbortController | null = null;

    const waiting = computed(() => requested.value && !toValue(current) && !expired.value);

    // A failed round is silent: the next one asks again, and the time limit speaks.
    const poll = usePoll(
        POLL_MS,
        {
            only: ['sheet'],
            showProgress: false,
            onHttpException: () => false,
            onNetworkError: () => false,
        },
        { autoStart: false },
    );

    watch(waiting, (isWaiting) => {
        if (!isWaiting) {
            return;
        }

        poll.start();
        const limit = window.setTimeout(() => {
            expired.value = true;
        }, WAIT_LIMIT_MS);

        onWatcherCleanup(() => {
            window.clearTimeout(limit);
            poll.stop();
        });
    });

    onScopeDispose(() => downloading?.abort());

    const register = (): void => {
        failure.value = null;
        pending.value = true;
        router.post(
            scopeSheetUrl(claimUuid, '/document'),
            {},
            {
                preserveScroll: true,
                preserveState: true,
                ...interruptibleWriteHandlers((message) => {
                    failure.value = message;
                }),
                onSuccess: () => {
                    requested.value = true;
                    expired.value = false;
                },
                onFinish: () => {
                    pending.value = false;
                },
            },
        );
    };

    const download = (): void => {
        downloading?.abort();
        const controller = new AbortController();
        const { signal } = controller;
        downloading = controller;
        failure.value = null;
        pending.value = true;

        void requestJson(scopeSheetUrl(claimUuid, '/document'), { signal })
            .then((payload) => {
                if (
                    typeof payload !== 'object' ||
                    payload === null ||
                    !('url' in payload) ||
                    typeof payload.url !== 'string'
                ) {
                    throw new Error('Unexpected document link.');
                }

                // The link is served as an attachment, so the page stays where it is.
                if (!signal.aborted) {
                    window.location.assign(payload.url);
                }
            })
            .catch((reason: unknown) => {
                if (!signal.aborted) {
                    failure.value = downloadFailure(reason);
                }
            })
            .finally(() => {
                if (!signal.aborted) {
                    pending.value = false;
                }
            });
    };

    const progress = computed(() => {
        if (!requested.value) {
            return '';
        }

        if (toValue(current)) {
            return 'The PDF is ready.';
        }

        return expired.value
            ? 'The PDF is still not ready. Reload the page in a few minutes.'
            : 'Preparing the PDF. This page updates by itself.';
    });

    return { pending, failure, waiting, progress, register, download };
}
