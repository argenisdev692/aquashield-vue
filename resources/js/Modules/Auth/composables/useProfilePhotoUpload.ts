import { onScopeDispose, readonly, shallowRef } from 'vue';
import { router } from '@inertiajs/vue3';
import { xsrfToken } from '@/lib/http';

/**
 * Profile photo transport for the account screen.
 *
 * The page selects a File; this composable owns the multipart request and the
 * follow-up Inertia reload that refreshes both the page prop and the shell
 * avatar. The server re-encodes to WebP and stores through StoragePort (R2).
 */
export class ProfilePhotoUploadError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'ProfilePhotoUploadError';
    }
}

const UPLOAD_TIMEOUT_MS = 60_000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null;

const isTimeout = (value: unknown): boolean =>
    value instanceof DOMException && value.name === 'TimeoutError';

function messageFrom(payload: unknown, status: number): string {
    // A 5xx body may carry an exception message; never surface it (same rule
    // as lib/http.ts). Field errors and 4xx copy are app-authored.
    if (status < 500 && isRecord(payload)) {
        const errors = payload.errors;

        if (
            isRecord(errors) &&
            Array.isArray(errors.photo) &&
            typeof errors.photo[0] === 'string'
        ) {
            return errors.photo[0];
        }

        if (typeof payload.message === 'string' && payload.message !== '') {
            return payload.message;
        }
    }

    return status === 419
        ? 'Your session expired. Reload the page and try again.'
        : 'The profile photo could not be saved. Try again.';
}

async function send(
    method: 'POST' | 'DELETE',
    signal: AbortSignal,
    body?: FormData,
): Promise<void> {
    const response = await fetch('/settings/profile/photo', {
        method,
        body,
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            'X-XSRF-TOKEN': xsrfToken(),
        },
        // An 8 MP phone photo can be slow, but it must not hang forever.
        signal: AbortSignal.any([signal, AbortSignal.timeout(UPLOAD_TIMEOUT_MS)]),
    });

    if (!response.ok) {
        const payload: unknown = await response.json().catch(() => null);
        throw new ProfilePhotoUploadError(messageFrom(payload, response.status));
    }
}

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
            await send(method, controller.signal, body);

            if (!controller.signal.aborted) {
                router.reload({ only: ['user'] });
            }
        } catch (exception) {
            if (controller.signal.aborted) {
                return;
            }

            if (isTimeout(exception)) {
                error.value = timeoutMessage;
            } else {
                error.value = exception instanceof Error ? exception.message : fallback;
            }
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
