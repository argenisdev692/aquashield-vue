// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type ReloadOptions = {
    only?: string[];
    onCancelToken?: (token: { cancel: () => void }) => void;
    onFinish?: () => void;
};

const { reload } = vi.hoisted(() => ({
    reload: vi.fn<(options: ReloadOptions) => void>(),
}));

vi.mock('@inertiajs/vue3', () => ({ router: { reload } }));

beforeEach(() => {
    vi.resetModules();
    reload.mockReset();
    window.history.replaceState({}, '', '/backups');
});

afterEach(() => {
    vi.useRealTimers();
});

describe('Inertia visit coordination', () => {
    it('cancels the current background reload before a newer table visit', async () => {
        const { cancelPendingReload, reloadCurrentPage } = await import('./visits');
        reloadCurrentPage({ only: ['rows'] });
        const options = reload.mock.calls[0]?.[0];
        const cancel = vi.fn<() => void>();
        options?.onCancelToken?.({ cancel });

        cancelPendingReload('/backups');

        expect(cancel).toHaveBeenCalledTimes(1);
    });

    it('supersedes an older reload instead of allowing both responses to commit', async () => {
        const { reloadCurrentPage } = await import('./visits');
        reloadCurrentPage({ only: ['rows'] });
        const first = reload.mock.calls[0]?.[0];
        const cancelFirst = vi.fn<() => void>();
        first?.onCancelToken?.({ cancel: cancelFirst });

        reloadCurrentPage({ only: ['total'] });
        const second = reload.mock.calls[1]?.[0];
        const cancelSecond = vi.fn<() => void>();
        second?.onCancelToken?.({ cancel: cancelSecond });

        expect(cancelFirst).toHaveBeenCalledTimes(1);

        first?.onFinish?.();
        expect(cancelSecond).not.toHaveBeenCalled();
    });

    it('holds a background reload until the current table visit finishes', async () => {
        const { beginTableVisit, endTableVisit, reloadCurrentPage } = await import('./visits');

        beginTableVisit();
        reloadCurrentPage({ only: ['rows'] });

        expect(reload).not.toHaveBeenCalled();

        endTableVisit();

        expect(reload).toHaveBeenCalledTimes(1);
    });

    it('cancels a background reload that never finishes after the timeout', async () => {
        vi.useFakeTimers();

        const { reloadCurrentPage, VISIT_TIMEOUT_MS } = await import('./visits');

        reloadCurrentPage({ only: ['rows'] });
        const options = reload.mock.calls[0]?.[0];
        const cancel = vi.fn<() => void>();
        options?.onCancelToken?.({ cancel });

        vi.advanceTimersByTime(VISIT_TIMEOUT_MS);

        expect(cancel).toHaveBeenCalledTimes(1);
    });
});
