/**
 * The claim file's documents: download a short-lived link, ask for a missing
 * agreement or assign the public adjuster, and watch for the PDF the queue then
 * writes.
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
import { HttpRequestError } from '@/lib/http';
import { httpErrorCopy, interruptibleWriteHandlers } from '@/lib/inertia-errors';
import { claimUrl } from '../definitions';
import { claimDocumentUrl } from './claimRequests';

export type ClaimDocument = 'agreement' | 'public-adjuster';

const POLL_MS = 5_000;
/** The queue answers in seconds. Past this, asking on in silence helps nobody. */
const WAIT_LIMIT_MS = 120_000;

const downloadFailure = (reason: unknown): string => {
    if (!(reason instanceof HttpRequestError)) {
        return 'The document could not be downloaded. Try again.';
    }

    if (reason.status === 404) {
        return 'That document is not available. Reload the page.';
    }

    // Without a status, the message already says what happened.
    return reason.status > 0 ? httpErrorCopy(reason.status) : reason.message;
};

export function useClaimDocuments(
    uuid: string,
    ready: MaybeRefOrGetter<Readonly<Record<ClaimDocument, boolean>>>,
) {
    const pending = shallowRef(false);
    const failure = shallowRef<string | null>(null);
    const requested = shallowRef<ClaimDocument | null>(null);
    const expired = shallowRef(false);
    let downloading: AbortController | null = null;

    const waiting = computed(
        () => requested.value !== null && !toValue(ready)[requested.value] && !expired.value,
    );

    // A failed round is silent: the next one asks again, and the time limit speaks.
    const poll = usePoll(
        POLL_MS,
        {
            only: ['claim'],
            showProgress: false,
            onHttpException: () => false,
            onNetworkError: () => false,
        },
        { autoStart: false },
    );

    watch([waiting, requested], ([isWaiting]) => {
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

    const options = (document: ClaimDocument) => {
        failure.value = null;
        pending.value = true;

        return {
            preserveScroll: true,
            ...interruptibleWriteHandlers((message) => {
                failure.value = message;
            }),
            onSuccess: () => {
                requested.value = document;
                expired.value = false;
            },
            onFinish: () => {
                pending.value = false;
            },
        };
    };

    const download = (document: ClaimDocument): void => {
        downloading?.abort();
        const controller = new AbortController();
        const { signal } = controller;
        downloading = controller;
        failure.value = null;
        pending.value = true;

        void claimDocumentUrl(uuid, document, signal)
            .then((url) => {
                // The link is served as an attachment, so the page stays where it is.
                if (!signal.aborted) {
                    window.location.assign(url);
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
        if (requested.value === null) {
            return '';
        }

        if (toValue(ready)[requested.value]) {
            return 'Your document is ready.';
        }

        return expired.value
            ? 'The document is still not ready. Reload the page in a few minutes.'
            : 'Preparing your document. This page updates by itself.';
    });

    return {
        pending,
        failure,
        /** The document being prepared, or null. */
        waitingFor: computed(() => (waiting.value ? requested.value : null)),
        progress,
        download,
        requestAgreement: (): void =>
            router.post(claimUrl(uuid, '/agreement'), {}, options('agreement')),
        assignAdjuster: (adjuster: string): void =>
            router.put(
                claimUrl(uuid, '/public-adjuster'),
                { public_adjuster_uuid: adjuster },
                options('public-adjuster'),
            ),
    };
}
