/** Streamed campaign downloads. One at a time: a second one aborts the first. */
import { onScopeDispose, readonly, shallowRef } from 'vue';
import { saveDownloadedFile } from '@/lib/download';
import { downloadFile, HttpRequestError } from '@/lib/http';
import { NETWORK_ERROR_COPY } from '@/lib/inertia-errors';
import { campaignExportUrl, type CampaignExportFormat } from '../listParams';

export function useCampaignDownloads() {
    const pending = shallowRef<'export' | 'report' | null>(null);
    const error = shallowRef<string | null>(null);
    let abort: AbortController | null = null;

    onScopeDispose(() => abort?.abort());

    const run = async (kind: 'export' | 'report', path: string, fallback: string) => {
        abort?.abort();
        const controller = new AbortController();
        abort = controller;
        error.value = null;
        pending.value = kind;

        try {
            const { blob, filename } = await downloadFile(path, controller.signal);
            saveDownloadedFile(blob, filename, fallback);
        } catch (cause) {
            if (cause instanceof DOMException && cause.name === 'AbortError') {
                return;
            }

            error.value = cause instanceof HttpRequestError ? cause.message : NETWORK_ERROR_COPY;
        } finally {
            if (abort === controller) {
                abort = null;
                pending.value = null;
            }
        }
    };

    return {
        pending: readonly(pending),
        error: readonly(error),
        exportCampaigns: (
            filters: { search: string; status: string },
            format: CampaignExportFormat,
        ) => void run('export', campaignExportUrl(filters, format), `campaigns.${format}`),
        downloadReport: (uuid: string) =>
            void run('report', `/campaigns/${uuid}/report`, 'campaign-report.pdf'),
    };
}
