// @vitest-environment jsdom
import { PiniaColada } from '@pinia/colada';
import { PiniaColadaAutoRefetch } from '@pinia/colada-plugin-auto-refetch';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpRequestError } from '@/lib/http';
import { renderComposable } from '@/test/composable';

const { requestJson, page } = vi.hoisted(() => ({
    requestJson: vi.fn<(path: string, options: { signal: AbortSignal }) => Promise<unknown>>(),
    page: { props: { authPermissions: [] as string[] } },
}));

vi.mock('@inertiajs/vue3', () => ({ usePage: () => page }));
vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    requestJson,
}));

import { HEADER_FEED_POLL_INTERVAL_MS, useHeaderFeed } from './useHeaderFeed';

const render = () =>
    renderComposable(
        () =>
            useHeaderFeed<string>({
                key: ['feed'],
                url: '/feed',
                permission: 'SEE_FEED',
                isItem: (value: unknown): value is string => typeof value === 'string',
            }),
        [createPinia(), [PiniaColada, { plugins: [PiniaColadaAutoRefetch()] }] as never],
    );

const advance = (milliseconds: number) => vi.advanceTimersByTimeAsync(milliseconds);

beforeEach(() => {
    vi.useFakeTimers();
    page.props.authPermissions = ['SEE_FEED'];
    requestJson.mockReset().mockResolvedValue({ count: 3, latest: ['a'] });
});

afterEach(() => {
    vi.useRealTimers();
});

describe('useHeaderFeed', () => {
    it('reads the feed, passes the abort signal and polls again', async () => {
        const { result, unmount } = render();
        await advance(0);

        expect(result.count.value).toBe(3);
        expect(result.latest.value).toEqual(['a']);
        expect(requestJson).toHaveBeenCalledWith('/feed', { signal: expect.any(AbortSignal) });

        requestJson.mockResolvedValue({ count: 5, latest: [] });
        await advance(HEADER_FEED_POLL_INTERVAL_MS);

        expect(result.count.value).toBe(5);
        unmount();
    });

    it('requests nothing without the permission', async () => {
        page.props.authPermissions = [];
        const { result, unmount } = render();
        await advance(HEADER_FEED_POLL_INTERVAL_MS * 2);

        expect(requestJson).not.toHaveBeenCalled();
        expect(result.allowed.value).toBe(false);
        expect(result.count.value).toBe(0);
        unmount();
    });

    it('stops polling after a refusal', async () => {
        requestJson.mockRejectedValue(new HttpRequestError('Forbidden', 403));
        const { result, unmount } = render();
        await advance(HEADER_FEED_POLL_INTERVAL_MS * 3);

        expect(requestJson).toHaveBeenCalledOnce();
        expect(result.count.value).toBe(0);
        unmount();
    });

    it('keeps polling after a server fault', async () => {
        requestJson.mockRejectedValueOnce(new HttpRequestError('Unavailable', 503));
        const { result, unmount } = render();
        await advance(HEADER_FEED_POLL_INTERVAL_MS);

        expect(result.count.value).toBe(3);
        unmount();
    });

    it('ignores a payload that is not a feed', async () => {
        requestJson.mockResolvedValue({ count: 3 });
        const { result, unmount } = render();
        await advance(0);

        expect(result.count.value).toBe(0);
        unmount();
    });

    it('stops polling once the shell is gone', async () => {
        const { unmount } = render();
        await advance(0);
        unmount();
        await advance(HEADER_FEED_POLL_INTERVAL_MS * 3);

        expect(requestJson).toHaveBeenCalledOnce();
    });
});
