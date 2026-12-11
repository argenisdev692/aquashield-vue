// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderComposable } from '@/test/composable';

const { downloadFile, saveDownloadedFile } = vi.hoisted(() => ({
    downloadFile: vi.fn<(path: string, signal?: AbortSignal) => Promise<unknown>>(),
    saveDownloadedFile: vi.fn<(blob: Blob, filename: string | null, fallback: string) => void>(),
}));

vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/http')>()),
    downloadFile,
}));
vi.mock('@/lib/download', () => ({ saveDownloadedFile }));

import { HttpRequestError } from '@/lib/http';
import { NETWORK_ERROR_COPY } from '@/lib/inertia-errors';
import { FORM_UNAVAILABLE_COPY, useW9Download } from './useW9Download';

const UUID = '0192f0c0-0000-7000-8000-000000000030';

beforeEach(() => {
    downloadFile.mockReset();
    saveDownloadedFile.mockReset();
});

describe('useW9Download', () => {
    it('fetches the form of that uuid and saves it under the name the server gave', async () => {
        const blob = new Blob(['%PDF-']);
        downloadFile.mockResolvedValue({ blob, filename: 'w-9-v2-signed.pdf' });
        const { result } = renderComposable(() => useW9Download());

        await result.download(UUID);

        expect(downloadFile).toHaveBeenCalledWith(`/w9-forms/${UUID}/pdf`, expect.any(AbortSignal));
        expect(saveDownloadedFile).toHaveBeenCalledWith(blob, 'w-9-v2-signed.pdf', 'w-9.pdf');
        expect(result.error.value).toBeNull();
        expect(result.pending.value).toBeNull();
    });

    it.each([
        [
            'a refusal keeps the server wording',
            new HttpRequestError('This action is unauthorized.', 403),
            'This action is unauthorized.',
        ],
        [
            'a missing official form says so',
            new HttpRequestError('The file could not be generated.', 503),
            FORM_UNAVAILABLE_COPY,
        ],
        ['a lost connection says that', new TypeError('Failed to fetch'), NETWORK_ERROR_COPY],
    ])('%s, and nothing is saved', async (_name, failure, message) => {
        downloadFile.mockRejectedValue(failure);
        const { result } = renderComposable(() => useW9Download());

        await result.download(UUID);

        expect(result.error.value).toBe(message);
        expect(saveDownloadedFile).not.toHaveBeenCalled();
        expect(result.pending.value).toBeNull();
    });

    it('is quiet when a newer download replaces the one that was aborted', async () => {
        downloadFile.mockRejectedValue(new DOMException('aborted', 'AbortError'));
        const { result } = renderComposable(() => useW9Download());

        await result.download(UUID);

        expect(result.error.value).toBeNull();
    });
});
