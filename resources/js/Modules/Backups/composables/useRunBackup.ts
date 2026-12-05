/**
 * Queue a database dump, then poll the lightweight status endpoint and reload
 * the rows once when the run reaches a terminal state.
 */
import { onScopeDispose, readonly, shallowRef } from 'vue';
import { usePage } from '@inertiajs/vue3';
import { HttpRequestError, requestJson } from '@/lib/http';
import { reloadCurrentPage } from '@/lib/visits';

export type RunBackupStatus = Modules.Backups.Domain.Enums.BackupRunStatus;

const REQUEST_TIMEOUT_MS = 30_000;
const POLL_INTERVAL_MS = 5_000;
const POLL_TIMEOUT_MS = 30 * 60_000;
const TABLE_PROPS = ['rows', 'total', 'currentPage', 'perPage', 'lastPage', 'filters', 'disks'];
const RUN_STATUSES: ReadonlySet<string> = new Set([
    'idle',
    'queued',
    'running',
    'succeeded',
    'failed',
    'skipped',
]);
const TERMINAL_STATUSES: ReadonlySet<RunBackupStatus> = new Set(['succeeded', 'failed', 'skipped']);

const TIMEOUT_COPY = 'The backup request timed out. Check your connection and try again.';

const isRunStatusData = (value: unknown): value is Modules.Backups.Data.BackupRunStatusData => {
    if (typeof value !== 'object' || value === null) {
        return false;
    }

    const record = value as Record<string, unknown>;

    return (
        typeof record.status === 'string' &&
        RUN_STATUSES.has(record.status) &&
        (record.updated_at === null || typeof record.updated_at === 'string')
    );
};

/** Product copy only, never the server's raw message. */
const messageFor = (cause: unknown): string => {
    if (cause instanceof DOMException && cause.name === 'TimeoutError') {
        return TIMEOUT_COPY;
    }

    const status = cause instanceof HttpRequestError ? cause.status : undefined;

    switch (status) {
        case 0:
            return TIMEOUT_COPY;
        case 403:
            return 'You do not have permission to run backups.';
        case 401:
        case 419:
            return 'Your session expired. Reload the page and sign in again.';
        case 429:
            return 'Too many backup requests. Wait a minute and try again.';
        default:
            return 'The backup could not be queued. Check that the queue worker is running and try again.';
    }
};

const terminalError = (status: RunBackupStatus): string | null => {
    if (status === 'failed') {
        return 'The backup failed. Check the audit trail and queue worker, then try again.';
    }

    return status === 'skipped'
        ? 'Another backup process held the lock, so this run was skipped.'
        : null;
};

export function useRunBackup() {
    const page = usePage<{ runStatus: Modules.Backups.Data.BackupRunStatusData }>();
    const initialStatus = page.props.runStatus.status;
    const initiallyActive = initialStatus === 'queued' || initialStatus === 'running';

    const pending = shallowRef(false);
    const polling = shallowRef(false);
    const status = shallowRef<RunBackupStatus>(initiallyActive ? initialStatus : 'idle');
    const error = shallowRef<string | null>(null);

    let pollTimer: number | null = null;
    let deadline: number | null = null;
    let abort: AbortController | null = null;
    let inFlight = false;
    let disposed = false;

    const clearPolling = (): void => {
        polling.value = false;
        abort?.abort();
        abort = null;

        if (pollTimer !== null) {
            window.clearTimeout(pollTimer);
            pollTimer = null;
        }

        if (deadline !== null) {
            window.clearTimeout(deadline);
            deadline = null;
        }
    };

    const applyStatus = (next: RunBackupStatus): void => {
        status.value = next;

        if (!TERMINAL_STATUSES.has(next)) {
            // A failed poll can recover; the retry notice must not outlive it.
            error.value = null;

            return;
        }

        clearPolling();
        error.value = terminalError(next);

        if (next === 'succeeded') {
            reloadCurrentPage({ only: TABLE_PROPS });
        }
    };

    const poll = async (): Promise<void> => {
        pollTimer = null;

        // A hidden tab does not poll; the next tick looks again.
        if (document.visibilityState === 'hidden') {
            schedulePoll();

            return;
        }

        const controller = new AbortController();
        abort = controller;

        try {
            const payload = await requestJson('/backups/run-status', {
                signal: AbortSignal.any([
                    controller.signal,
                    AbortSignal.timeout(REQUEST_TIMEOUT_MS),
                ]),
            });

            if (!isRunStatusData(payload)) {
                throw new Error('Invalid backup run status response.');
            }

            if (!controller.signal.aborted) {
                applyStatus(payload.status);
            }
        } catch (cause) {
            if (controller.signal.aborted) {
                return;
            }

            if (cause instanceof HttpRequestError && [401, 403, 419].includes(cause.status)) {
                clearPolling();
                status.value = 'failed';
                error.value = messageFor(cause);

                return;
            }

            error.value = 'Backup status could not be refreshed. Retrying…';
        }

        if (polling.value && abort === controller) {
            schedulePoll();
        }
    };

    const schedulePoll = (): void => {
        pollTimer = window.setTimeout(() => void poll(), POLL_INTERVAL_MS);
    };

    const startPolling = (): void => {
        clearPolling();
        polling.value = true;
        deadline = window.setTimeout(() => {
            clearPolling();
            status.value = 'failed';
            error.value =
                'The backup is still queued or running. Refresh later to check its status.';
        }, POLL_TIMEOUT_MS);
        schedulePoll();
    };

    if (initiallyActive) {
        startPolling();
    }

    onScopeDispose(() => {
        disposed = true;
        clearPolling();
    });

    /** Resolves `true` when the job was accepted. */
    const run = async (): Promise<boolean> => {
        if (inFlight || polling.value) {
            return false;
        }

        inFlight = true;
        pending.value = true;
        error.value = null;

        try {
            await requestJson('/backups/run', {
                method: 'POST',
                signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
            });

            // The job is queued either way, but a page that was left must not poll.
            if (disposed) {
                return true;
            }

            status.value = 'queued';
            startPolling();
            reloadCurrentPage({ only: TABLE_PROPS });

            return true;
        } catch (cause) {
            status.value = 'idle';
            error.value = messageFor(cause);

            return false;
        } finally {
            inFlight = false;
            pending.value = false;
        }
    };

    const reset = (): void => {
        clearPolling();
        status.value = 'idle';
        error.value = null;
    };

    return {
        run,
        reset,
        pending: readonly(pending),
        polling: readonly(polling),
        status: readonly(status),
        error: readonly(error),
    };
}
