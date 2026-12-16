import { onScopeDispose, readonly, shallowRef } from 'vue';
import { router } from '@inertiajs/vue3';
import { HttpRequestError, requestJson } from '@/lib/http';

/**
 * Profile photo transport for the account screen.
 *
 * The page selects a File; this composable owns the multipart request and the
 * follow-up Inertia reload that refreshes both the page prop and the shell
 * avatar. The server re-encodes to WebP and stores through StoragePort (R2).
 */
const UPLOAD_TIMEOUT_MS = 60_000;

/** Only app copy reaches the screen: a 5xx body can carry an exception message. */
const messageFrom = (cause: unknown, timeoutMessage: string, fallback: string): string => {
    if (!(cause instanceof HttpRequestError) || cause.status >= 500) {
        return fallback;
    }

    // `requestJson` reports its own time limit with status 0.
    if (cause.status === 0) {
        return timeoutMessage;
    }

    if (cause.status === 419) {
        return 'Your session expired. Reload the page and try again.';
    }

    return cause.fieldErrors.photo ?? cause.message;
};

export function useProfilePhotoUpload() {
    const uploading = shallowRef(false);
    const error = shallowRef<string | null>(null);

    // A newer pick or leaving the page supersedes the request in flight.
    let request: AbortController | null = null;
    onScopeDispose(() => {
        request?.abort();
        request = null;
    });

    const run = async (
        method: 'POST' | 'DELETE',
        body: FormData | undefined,
        timeoutMessage: string,
        fallback: string,
    ): Promise<void> => {
        request?.abort();
        const controller = new AbortController();
        request = controller;
        uploading.value = true;
        error.value = null;

        try {
            await requestJson('/settings/profile/photo', {
                method,
                body,
                signal: controller.signal,
                // An 8 MP phone photo can be slow, but it must not hang forever.
                timeoutMs: UPLOAD_TIMEOUT_MS,
            });

            if (!controller.signal.aborted) {
                router.reload({ only: ['user'] });
            }
        } catch (caught) {
            if (controller.signal.aborted) {
                return;
            }

            error.value = messageFrom(caught, timeoutMessage, fallback);
        } finally {
            if (request === controller) {
                request = null;
                uploading.value = false;
            }
        }
    };

    const upload = (file: File): Promise<void> => {
        const body = new FormData();
        body.append('photo', file);

        return run(
            'POST',
            body,
            'The upload timed out. Try again.',
            'The profile photo could not be saved. Try again.',
        );
    };

    const remove = (): Promise<void> =>
        run(
            'DELETE',
            undefined,
            'The request timed out. Try again.',
            'The profile photo could not be removed. Try again.',
        );

    return { uploading: readonly(uploading), error: readonly(error), upload, remove };
}
