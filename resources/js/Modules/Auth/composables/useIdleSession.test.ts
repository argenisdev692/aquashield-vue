// @vitest-environment jsdom
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderComposable } from '@/test/composable';

/**
 * The idle clock is a security control: the warning appears on time, the grace
 * countdown ends in a real logout, and activity over the dialog is not consent.
 */
const { performLogout } = vi.hoisted(() => ({ performLogout: vi.fn<() => void>() }));

vi.mock('@/lib/auth', () => ({ useLogout: () => performLogout }));

vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/http')>()),
    xsrfToken: () => 'test-token',
}));

import { useIdleSession } from './useIdleSession';

const fetchMock = vi.fn<() => Promise<{ status: number; ok: boolean }>>(() =>
    Promise.resolve({ status: 204, ok: true }),
);

const render = () =>
    renderComposable(() =>
        useIdleSession({
            warnAfterSeconds: 3,
            graceSeconds: 2,
            keepAliveEndpoint: '/auth/keep-alive',
            logoutEndpoint: '/logout',
        }),
    );

beforeEach(() => {
    vi.useFakeTimers();
    performLogout.mockReset();
    fetchMock.mockClear();
    vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

describe('useIdleSession', () => {
    it('warns at the threshold and counts the grace period down', () => {
        const { result, unmount } = render();

        vi.advanceTimersByTime(2_000);
        expect(result.visible.value).toBe(false);

        vi.advanceTimersByTime(1_000);
        expect(result.visible.value).toBe(true);
        expect(result.remainingSeconds.value).toBe(2);

        vi.advanceTimersByTime(1_000);
        expect(result.remainingSeconds.value).toBe(1);
        unmount();
    });

    it('ignores activity while the dialog is open and logs out exactly once', () => {
        const { unmount } = render();

        vi.advanceTimersByTime(3_000);
        window.dispatchEvent(new Event('pointerdown'));
        vi.advanceTimersByTime(12_000);

        expect(performLogout).toHaveBeenCalledTimes(1);
        unmount();
    });

    it('keeps the session alive on demand', async () => {
        const { result, unmount } = render();

        vi.advanceTimersByTime(3_000);
        await result.keepSession();
        await flushPromises();

        expect(fetchMock).toHaveBeenCalledWith('/auth/keep-alive', expect.anything());
        expect(result.visible.value).toBe(false);
        unmount();
    });

    it('keeps the warning open when the keep-alive fails', async () => {
        fetchMock.mockResolvedValueOnce({ status: 500, ok: false });
        const { result, unmount } = render();

        vi.advanceTimersByTime(3_000);
        await result.keepSession();

        expect(result.visible.value).toBe(true);
        expect(result.keepError.value).not.toBeNull();
        expect(performLogout).not.toHaveBeenCalled();
        unmount();
    });

    it('resets the clock on interaction, and stops the timer on unmount', () => {
        const { result, unmount } = render();

        vi.advanceTimersByTime(2_000);
        window.dispatchEvent(new Event('pointerdown'));
        vi.advanceTimersByTime(2_000);
        expect(result.visible.value).toBe(false);

        unmount();
        expect(vi.getTimerCount()).toBe(0);
    });
});
