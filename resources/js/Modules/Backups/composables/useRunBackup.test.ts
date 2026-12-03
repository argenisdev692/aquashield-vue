// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpRequestError } from '@/lib/http';
import { renderComposable } from '@/test/composable';

const { pageProps, reloadCurrentPage, requestJson } = vi.hoisted(() => ({
    pageProps: { runStatus: { status: 'idle', updated_at: null } },
    reloadCurrentPage: vi.fn<(options?: unknown) => void>(),
    requestJson: vi.fn<(path: string, options?: unknown) => Promise<unknown>>(),
}));

vi.mock('@inertiajs/vue3', () => ({ usePage: () => ({ props: pageProps }) }));
vi.mock('@/lib/visits', () => ({ reloadCurrentPage }));
vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/http')>()),
    requestJson,
}));

import { useRunBackup } from './useRunBackup';

const tableProps = ['rows', 'total', 'currentPage', 'perPage', 'lastPage', 'filters', 'disks'];

beforeEach(() => {
    vi.useFakeTimers();
    pageProps.runStatus.status = 'idle';
    reloadCurrentPage.mockReset();
    requestJson.mockReset();
    requestJson.mockResolvedValue({ status: 'queued', updated_at: null });
});

afterEach(() => {
    vi.useRealTimers();
});

const start = () => renderComposable(() => useRunBackup()).result;
const advance = (milliseconds = 5_000) => vi.advanceTimersByTimeAsync(milliseconds);
const answer = (status: string) => requestJson.mockResolvedValueOnce({ status, updated_at: null });

describe('useRunBackup', () => {
    it('queues once, starts polling and refreshes the table props', async () => {
        const backup = start();

        const first = backup.run();
        const second = backup.run();

        expect(await second).toBe(false);
        expect(await first).toBe(true);
        expect(requestJson).toHaveBeenCalledTimes(1);
        expect(requestJson).toHaveBeenCalledWith('/backups/run', {
            method: 'POST',
            signal: expect.any(AbortSignal),
        });
        expect(backup.status.value).toBe('queued');
        expect(backup.polling.value).toBe(true);
        expect(reloadCurrentPage).toHaveBeenCalledWith({ only: tableProps });
    });

    it('shows actionable copy when the request times out', async () => {
        requestJson.mockRejectedValueOnce(new HttpRequestError('The request timed out.', 0));
        const backup = start();

        expect(await backup.run()).toBe(false);

        expect(backup.pending.value).toBe(false);
        expect(backup.status.value).toBe('idle');
        expect(backup.error.value).toBe(
            'The backup request timed out. Check your connection and try again.',
        );
        expect(reloadCurrentPage).not.toHaveBeenCalled();
    });

    it('polls until success and then refreshes the rows', async () => {
        const backup = start();
        await backup.run();
        answer('running');
        answer('succeeded');

        await advance();
        expect(backup.status.value).toBe('running');
        await advance();

        expect(backup.status.value).toBe('succeeded');
        expect(backup.polling.value).toBe(false);
        expect(reloadCurrentPage).toHaveBeenCalledTimes(2);
    });

    it('clears a transient polling error when the next poll succeeds', async () => {
        const backup = start();
        await backup.run();

        requestJson.mockRejectedValueOnce(new Error('network down'));
        await advance();
        expect(backup.error.value).toContain('could not be refreshed');

        answer('running');
        await advance();
        expect(backup.error.value).toBeNull();
    });

    it('stops polling on a failed terminal status', async () => {
        const backup = start();
        await backup.run();
        answer('failed');

        await advance();

        expect(backup.polling.value).toBe(false);
        expect(backup.error.value).toContain('The backup failed.');
    });

    it('resumes polling when the page loads during an active run', async () => {
        pageProps.runStatus.status = 'running';
        const backup = start();
        expect(backup.polling.value).toBe(true);

        answer('succeeded');
        await advance();

        expect(backup.status.value).toBe('succeeded');
        expect(backup.polling.value).toBe(false);
    });

    it('does not start polling when the page was left while queuing', async () => {
        const { result: backup, unmount } = renderComposable(() => useRunBackup());

        const queued = backup.run();
        unmount();
        await queued;
        await advance(60_000);

        expect(requestJson).toHaveBeenCalledTimes(1);
        expect(reloadCurrentPage).not.toHaveBeenCalled();
    });

    it('stops after the polling deadline', async () => {
        const backup = start();
        await backup.run();
        requestJson.mockResolvedValue({ status: 'running', updated_at: null });

        await advance(30 * 60_000);

        expect(backup.status.value).toBe('failed');
        expect(backup.polling.value).toBe(false);
        expect(backup.error.value).toContain('still queued or running');
    });
});
