/**
 * The W-9 as a PDF, fetched instead of navigated to: a refusal (expired session,
 * throttle, the official form missing) stays a message on the page the user is on,
 * not a server error page that replaces the app. One at a time: a second download
 * aborts the first.
 */
import { onScopeDispose, readonly, shallowRef } from 'vue';
import { saveDownloadedFile } from '@/lib/download';
import { downloadFile, HttpRequestError } from '@/lib/http';
import { NETWORK_ERROR_COPY } from '@/lib/inertia-errors';

/** The server answers 503 when the reviewed form is missing from its bucket. */
export const FORM_UNAVAILABLE_COPY =
    'The official W-9 form is not available right now. Ask an administrator to restore it.';

export function useW9Download() {
    /** The uuid of the form being fetched, if any. */
    const pending = shallowRef<string | null>(null);
    const error = shallowRef<string | null>(null);
    let abort: AbortController | null = null;

    onScopeDispose(() => abort?.abort());

    const download = async (uuid: string): Promise<void> => {
        abort?.abort();
        const controller = new AbortController();
        abort = controller;
        error.value = null;
        pending.value = uuid;

        try {
            const { blob, filename } = await downloadFile(
                `/w9-forms/${uuid}/pdf`,
                controller.signal,
            );
            saveDownloadedFile(blob, filename, 'w-9.pdf');
        } catch (cause) {
            if (cause instanceof DOMException && cause.name === 'AbortError') {
                return;
            }

            error.value =
                cause instanceof HttpRequestError
                    ? cause.status === 503
                        ? FORM_UNAVAILABLE_COPY
                        : cause.message
                    : NETWORK_ERROR_COPY;
        } finally {
            if (abort === controller) {
                abort = null;
                pending.value = null;
            }
        }
    };

    return { pending: readonly(pending), error: readonly(error), download };
}
