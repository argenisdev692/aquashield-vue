// @vitest-environment jsdom
/** The three query plugins together, wired in the order the app uses. */
import { PiniaColada, useMutation, useQuery } from '@pinia/colada';
import { PiniaColadaAutoRefetch } from '@pinia/colada-plugin-auto-refetch';
import { PiniaColadaRetry } from '@pinia/colada-plugin-retry';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpRequestError } from '@/lib/http';
import { QUERY_RETRY } from '@/lib/query-retry';
import { renderComposable } from '@/test/composable';

const { reportClientError } = vi.hoisted(() => ({
    reportClientError: vi.fn<(kind: string, error: unknown, info?: string) => void>(),
}));

vi.mock('./clientErrors', () => ({ reportClientError }));

import { reportQueryFailures } from './reportQueryFailures';

const plugins = () => [
    createPinia(),
    [
        PiniaColada,
        {
            plugins: [PiniaColadaAutoRefetch(), PiniaColadaRetry(QUERY_RETRY), reportQueryFailures],
        },
    ] as never,
];

const advance = (milliseconds: number) => vi.advanceTimersByTimeAsync(milliseconds);
const serverDown = () => new HttpRequestError('x', 503);

/* A status poll at the shortest interval the app uses. */
const poll = (query: () => Promise<string>) =>
    renderComposable(
        () =>
            useQuery({
                key: ['social-media', 'generation', 'jane@example.com'],
                query,
                staleTime: 0,
                autoRefetch: (state) => (state.status === 'error' ? false : 2_500),
            }),
        plugins(),
    );

beforeEach(() => {
    vi.useFakeTimers();
    reportClientError.mockReset();
});

afterEach(() => {
    vi.useRealTimers();
});

describe('query resilience', () => {
    it('hides a passing failure and keeps polling after it', async () => {
        const query = vi.fn<() => Promise<string>>().mockResolvedValue('generating');
        const { result, unmount } = poll(query);
        await advance(0);
        query.mockRejectedValueOnce(serverDown());

        await advance(2_500);
        expect(result.status.value).toBe('success');
        await advance(1_000);
        const recovered = query.mock.calls.length;
        await advance(2_500);

        expect(recovered).toBe(3);
        expect(query.mock.calls.length).toBeGreaterThan(recovered);
        expect(result.error.value).toBeNull();
        expect(reportClientError).not.toHaveBeenCalled();
        unmount();
    });

    it('gives up after two retries, stops polling and reports once', async () => {
        const query = vi.fn<() => Promise<string>>().mockRejectedValue(serverDown());
        const { result, unmount } = poll(query);

        await advance(60_000);

        expect(query).toHaveBeenCalledTimes(3);
        expect(result.status.value).toBe('error');
        expect(reportClientError).toHaveBeenCalledOnce();
        expect(reportClientError).toHaveBeenCalledWith(
            'query',
            expect.any(HttpRequestError),
            'query social-media/generation status 503',
        );
        unmount();
    });

    it.each([404, 422, 429])('does not retry a %i, but reports it', async (status) => {
        const query = vi
            .fn<() => Promise<string>>()
            .mockRejectedValue(new HttpRequestError('x', status));
        const { unmount } = poll(query);

        await advance(60_000);

        expect(query).toHaveBeenCalledTimes(1);
        expect(reportClientError).toHaveBeenCalledOnce();
        unmount();
    });

    it.each([401, 403, 419])('neither retries nor reports a %i', async (status) => {
        const query = vi
            .fn<() => Promise<string>>()
            .mockRejectedValue(new HttpRequestError('x', status));
        const { unmount } = poll(query);

        await advance(60_000);

        expect(query).toHaveBeenCalledTimes(1);
        expect(reportClientError).not.toHaveBeenCalled();
        unmount();
    });

    it('never repeats a write', async () => {
        const write = vi.fn<() => Promise<void>>().mockRejectedValue(serverDown());
        const { result, unmount } = renderComposable(
            () => useMutation({ mutation: write }),
            plugins(),
        );

        result.mutate();
        await advance(60_000);

        expect(write).toHaveBeenCalledTimes(1);
        unmount();
    });

    it('drops a pending retry when the screen is left', async () => {
        const query = vi.fn<() => Promise<string>>().mockRejectedValue(serverDown());
        const { unmount } = poll(query);
        await advance(0);

        unmount();
        await advance(60_000);

        expect(query).toHaveBeenCalledTimes(1);
    });
});
