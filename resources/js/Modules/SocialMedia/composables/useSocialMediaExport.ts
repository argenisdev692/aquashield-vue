/**
 * Exports of the applied view: the queued PDF with its status poll, and the
 * streamed CSV/XLSX download. The queued UUID survives a refresh.
 */
import { computed, onScopeDispose, shallowRef } from 'vue';
import { useMutation, useQuery } from '@pinia/colada';
import { useDocumentVisibility } from '@vueuse/core';
import { saveDownloadedFile } from '@/lib/download';
import { downloadFile, HttpRequestError, requestJson } from '@/lib/http';
import { NETWORK_ERROR_COPY } from '@/lib/inertia-errors';
import { shouldStopPolling } from '@/lib/query-retry';
import type { SocialMediaExportFilters } from '../listParams';
import { POLL_INTERVAL_MS } from './constants';
import { isRecord, unwrapData } from './payload';
import { readSession, writeSession } from './session';

type SocialMediaExport = Modules.SocialMedia.Application.DTOs.SocialMediaExportData;

const STORAGE_KEY = 'social-media:export-uuid';

const readExport = (payload: unknown): SocialMediaExport => {
    const data = unwrapData(payload);

    if (
        !isRecord(data) ||
        typeof data.uuid !== 'string' ||
        typeof data.status !== 'string' ||
        (data.download_url !== null && typeof data.download_url !== 'string')
    ) {
        throw new Error('The export service returned a payload this client cannot read.');
    }

    return data as unknown as SocialMediaExport;
};

/** Only the filters that were set. */
const applied = (filters: SocialMediaExportFilters): Record<string, string> =>
    Object.fromEntries(
        Object.entries(filters)
            .map(([key, value]) => [key, String(value ?? '').trim()])
            .filter(([, value]) => value !== ''),
    );

export function useSocialMediaExport() {
    const uuid = shallowRef(readSession(STORAGE_KEY));
    const visibility = useDocumentVisibility();

    const commit = (next: string | null): void => {
        uuid.value = next;
        writeSession(STORAGE_KEY, next);
    };

    const queue = useMutation({
        mutation: async (filters: SocialMediaExportFilters) =>
            readExport(
                await requestJson('/social-media/exports/pdf', {
                    method: 'POST',
                    body: applied(filters),
                }),
            ),
        onSuccess: (record) => commit(record.uuid),
    });

    const status = useQuery(() => {
        const id = uuid.value;

        return {
            key: ['social-media', 'export', id],
            query: async ({ signal }): Promise<SocialMediaExport> =>
                readExport(await requestJson(`/social-media/exports/${id}`, { signal })),
            // A hidden tab does not poll.
            enabled: id !== null && visibility.value === 'visible',
            staleTime: 0,
            gcTime: 300_000,
            autoRefetch: (state) =>
                !shouldStopPolling(state) &&
                (state.data?.status === 'queued' || state.data?.status === 'processing')
                    ? POLL_INTERVAL_MS
                    : false,
        };
    });

    const record = computed(() => (uuid.value === null ? undefined : status.data.value));
    const statusError = computed(() => {
        const cause = uuid.value === null ? null : status.error.value;

        if (!cause) {
            return null;
        }

        return cause instanceof HttpRequestError
            ? cause.message
            : 'The export status could not be refreshed. Check your connection and try again.';
    });

    const downloading = shallowRef<'csv' | 'xlsx' | null>(null);
    const downloadError = shallowRef<string | null>(null);
    let abort: AbortController | null = null;

    onScopeDispose(() => abort?.abort());

    const download = async (
        format: 'csv' | 'xlsx',
        filters: SocialMediaExportFilters,
    ): Promise<void> => {
        const params = new URLSearchParams({ ...applied(filters), format });
        abort?.abort();
        const controller = new AbortController();
        abort = controller;
        downloadError.value = null;
        downloading.value = format;

        try {
            const file = await downloadFile(
                `/social-media/export?${params.toString()}`,
                controller.signal,
            );
            saveDownloadedFile(file.blob, file.filename, `social-media.${format}`);
        } catch (cause) {
            if (!(cause instanceof DOMException && cause.name === 'AbortError')) {
                downloadError.value =
                    cause instanceof HttpRequestError ? cause.message : NETWORK_ERROR_COPY;
            }
        } finally {
            if (abort === controller) {
                downloading.value = null;
            }
        }
    };

    return {
        queuePdf: (filters: SocialMediaExportFilters) => queue.mutate(filters),
        isQueueing: computed(() => queue.asyncStatus.value === 'loading'),
        queueError: queue.error,
        record,
        statusError,
        retryStatus: () => void status.refetch(),
        download,
        downloading,
        downloadError,
    };
}
