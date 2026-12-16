// @vitest-environment jsdom
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderComposable } from '@/test/composable';

/**
 * The idle clock is a security control: the warning appears on time, the grace
 * countdown ends in a real logout, and activity over the dialog is not consent.
 */
const { performLogout } = vi.hoisted(() => ({
    performLogout: vi.fn<(options?: { onFailure?: () => void }) => void>(),
}));

vi.mock('@/lib/auth', () => ({ useLogout: () => performLogout }));

vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/http')>()),
    xsrfToken: () => 'test-token',
}));

import { LAST_ACTIVITY_STORAGE_KEY, useIdleSession } from './useIdleSession';

const fetchMock = vi.fn<() => Promise<{ status: number; ok: boolean }>>(() =>
    Promise.resolve({ status: 204, ok: true }),
);

const render = (warnAfterSeconds = 3) =>
    renderComposable(() =>
        useIdleSession({
            warnAfterSeconds,
            graceSeconds: 2,
            keepAliveEndpoint: '/auth/keep-alive',
            logoutEndpoint: '/logout',
        }),
    );

beforeEach(() => {
    vi.useFakeTimers();
    window.localStorage.clear();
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

    it('does not warn while another tab is in use', () => {
        const { result, unmount } = render();

        for (let second = 0; second < 8; second += 1) {
            vi.advanceTimersByTime(1_000);
            window.localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(Date.now()));
        }

        expect(result.visible.value).toBe(false);
        expect(performLogout).not.toHaveBeenCalled();
        unmount();
    });

    it('closes the warning when another tab becomes active', () => {
        const { result, unmount } = render();

        vi.advanceTimersByTime(3_500);
        window.localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(Date.now()));
        vi.advanceTimersByTime(500);

        expect(result.visible.value).toBe(false);
        unmount();
    });

    it('sends no heartbeat while nobody is using the page', async () => {
        const { unmount } = render(300);

        await vi.advanceTimersByTimeAsync(299_000);

        expect(fetchMock).not.toHaveBeenCalled();
        unmount();
    });

    it('beats once after activity, then stays quiet', async () => {
        const { unmount } = render(300);

        await vi.advanceTimersByTimeAsync(10_000);
        window.dispatchEvent(new Event('pointerdown'));
        await vi.advanceTimersByTimeAsync(240_000);

        expect(fetchMock).toHaveBeenCalledTimes(1);
        unmount();
    });

    it('retries a failed heartbeat once per interval until one lands', async () => {
        fetchMock.mockResolvedValueOnce({ status: 500, ok: false });
        const { unmount } = render(300);

        await vi.advanceTimersByTimeAsync(10_000);
        window.dispatchEvent(new Event('pointerdown'));
        await vi.advanceTimersByTimeAsync(240_000);

        expect(fetchMock).toHaveBeenCalledTimes(2);
        unmount();
    });

    it('arms the clock again when the sign out fails', () => {
        performLogout.mockImplementationOnce((options) => options?.onFailure?.());
        const { result, unmount } = render();

        vi.advanceTimersByTime(5_000);
        expect(performLogout).toHaveBeenCalledTimes(1);
        expect(result.visible.value).toBe(true);
        expect(result.keepError.value).not.toBeNull();

        vi.advanceTimersByTime(2_000);
        expect(performLogout).toHaveBeenCalledTimes(2);
        unmount();
    });
});
