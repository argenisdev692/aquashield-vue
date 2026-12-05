// @vitest-environment jsdom
/**
 * Runs against the real Inertia router with a transport that fails, because the
 * monitor depends on an order Inertia does not document: `networkError` first,
 * then the `finish` that names the visit. An upgrade that changes it fails here.
 */
import { http, router } from '@inertiajs/vue3';
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { writeFailureHandlers } from '@/lib/inertia-errors';
import { renderComposable } from '@/test/composable';

const { flushClientErrors, reportClientError } = vi.hoisted(() => ({
    flushClientErrors: vi.fn<() => void>(),
    reportClientError: vi.fn<(kind: string, error: unknown, info?: string) => void>(),
}));

vi.mock('./clientErrors', () => ({ flushClientErrors, reportClientError }));

import { useConnectionMonitor } from './useConnectionMonitor';

const request = vi.fn<() => Promise<never>>(() => Promise.reject(new Error('socket closed')));
let mounted: { unmount: () => void } | null = null;

const monitor = () => {
    const rendered = renderComposable(useConnectionMonitor);
    mounted = rendered;

    return rendered.result;
};

const advance = async (milliseconds: number): Promise<void> => {
    await vi.advanceTimersByTimeAsync(milliseconds);
    await flushPromises();
};

beforeAll(() => {
    http.setClient({ request });
    router.init({
        initialPage: {
            component: 'Test',
            props: { errors: {} },
            url: '/',
            version: '1',
            flash: {},
            rescuedProps: [],
            rememberedState: {},
        },
        resolveComponent: async () => ({}),
        swapComponent: async () => {},
    });
});

beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    request.mockClear();
    reportClientError.mockClear();
});

afterEach(() => {
    mounted?.unmount();
    mounted = null;
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('useConnectionMonitor', () => {
    it('asks a failed page again twice, then offers a manual retry', async () => {
        const { notice, retry } = monitor();

        router.get('/leads');
        await advance(0);
        expect(notice.value).toBe('retrying');

        await advance(1_000);
        await advance(2_000);
        expect(request).toHaveBeenCalledTimes(3);
        expect(notice.value).toBe('load');

        await advance(60_000);
        expect(request).toHaveBeenCalledTimes(3);

        retry();
        await advance(0);
        expect(request).toHaveBeenCalledTimes(4);
        expect(reportClientError).toHaveBeenCalledWith('network', expect.anything(), 'visit get');
    });

    it('never repeats a write', async () => {
        const { notice } = monitor();

        router.post('/leads', { name: 'Ada' });
        await advance(60_000);

        expect(request).toHaveBeenCalledTimes(1);
        expect(notice.value).toBe('write');
        expect(reportClientError).toHaveBeenCalledWith('network', expect.anything(), 'visit post');
    });

    it('drops a pending retry when the user goes somewhere else', async () => {
        const { notice } = monitor();

        router.get('/leads');
        await advance(0);
        request.mockImplementationOnce(() => new Promise(() => {}));
        router.get('/posts');
        await advance(60_000);

        expect(request).toHaveBeenCalledTimes(2);
        expect(notice.value).toBeNull();
    });

    it('stops retrying once its owner is gone', async () => {
        monitor();

        router.get('/leads');
        await advance(0);
        mounted?.unmount();
        mounted = null;
        await advance(60_000);

        expect(request).toHaveBeenCalledTimes(1);
    });

    it('says when part of the app did not load, until dismissed', () => {
        const { notice, dismiss } = monitor();

        window.dispatchEvent(new Event('vite:preloadError'));
        expect(notice.value).toBe('chunk');

        dismiss();
        expect(notice.value).toBeNull();
    });

    it('logs a write whose screen handles the failure itself', () => {
        monitor();

        writeFailureHandlers(() => undefined).onNetworkError();

        expect(reportClientError).toHaveBeenCalledWith('network', null, 'visit write');
    });
});
