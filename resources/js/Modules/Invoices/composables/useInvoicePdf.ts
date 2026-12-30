/**
 * The PDF of one invoice. A plain link would turn a refusal (a throttle, an
 * expired session, a failed render) into an error page or a broken download, so
 * the bytes are fetched and the reason stays on screen.
 */
import { onScopeDispose, readonly, shallowRef } from 'vue';
import { saveDownloadedFile } from '@/lib/download';
import { downloadFile, userMessage } from '@/lib/http';
import { invoiceUrl } from '../definitions';

const FAILED = 'The PDF could not be downloaded. Check your connection and try again.';

export function useInvoicePdf() {
    const pending = shallowRef(false);
    const error = shallowRef<string | null>(null);
    const controller = new AbortController();

    onScopeDispose(() => controller.abort());

    const download = async (uuid: string, number: string): Promise<void> => {
        if (pending.value) {
            return;
        }

        pending.value = true;
        error.value = null;

        try {
            const file = await downloadFile(invoiceUrl(uuid, '/pdf'), controller.signal);
            saveDownloadedFile(file.blob, file.filename, `invoice-${number}.pdf`);
        } catch (cause) {
            if (!controller.signal.aborted) {
                error.value = userMessage(cause, FAILED);
            }
        } finally {
            pending.value = false;
        }
    };

    return { pending: readonly(pending), error: readonly(error), download };
}
