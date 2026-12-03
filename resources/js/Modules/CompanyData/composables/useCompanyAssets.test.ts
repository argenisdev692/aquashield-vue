// @vitest-environment jsdom
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderComposable } from '@/test/composable';

vi.mock('@/lib/http', () => ({ xsrfToken: () => 'xsrf-token' }));

import { useCompanyAssets } from './useCompanyAssets';

const initial: Modules.CompanyData.Data.CompanyAssetsDto = {
    logo_url: null,
    logo_white_url: null,
    mark_url: null,
    signature_url: null,
};
const updated = { ...initial, logo_url: '/signed/logo.webp' };

const file = () => new File(['image'], 'logo.png', { type: 'image/png' });
const response = (payload: unknown, status = 200): Response =>
    ({
        ok: status >= 200 && status < 300,
        status,
        json: async () => payload,
    }) as Response;

const fetchMock = vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>();

/** A request that only settles when its signal aborts. */
const hang = (_input: RequestInfo | URL, init?: RequestInit) =>
    new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
        });
    });

beforeEach(() => {
    vi.useFakeTimers();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe('useCompanyAssets', () => {
    it('uploads with CSRF and an abort signal, then publishes the server state', async () => {
        fetchMock.mockResolvedValueOnce(response(updated));
        const { result } = renderComposable(() => useCompanyAssets(initial));

        expect(await result.upload('logo', file())).toBe(true);

        expect(fetchMock).toHaveBeenCalledWith(
            '/company-data/assets/logo',
            expect.objectContaining({
                method: 'POST',
                credentials: 'same-origin',
                headers: expect.objectContaining({ 'X-XSRF-TOKEN': 'xsrf-token' }),
                signal: expect.any(AbortSignal),
            }),
        );
        expect(result.assets.value).toEqual(updated);
        expect(result.pending.value).toBeNull();
    });

    it('blocks a same-tick duplicate mutation', async () => {
        fetchMock.mockResolvedValueOnce(response(updated));
        const { result } = renderComposable(() => useCompanyAssets(initial));

        const first = result.upload('logo', file());
        const second = result.remove('logo');

        expect(await second).toBe(false);
        expect(await first).toBe(true);
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('clears pending and reports a timeout', async () => {
        fetchMock.mockImplementationOnce(hang);
        const { result } = renderComposable(() => useCompanyAssets(initial));

        const request = result.upload('logo', file());
        expect(result.pending.value).toBe('logo');
        await vi.advanceTimersByTimeAsync(30_000);

        expect(await request).toBe(false);
        expect(result.pending.value).toBeNull();
        expect(result.error.value).toMatch(/timed out/i);
    });

    it('aborts an in-flight mutation on unmount', async () => {
        fetchMock.mockImplementationOnce(hang);
        const { result, unmount } = renderComposable(() => useCompanyAssets(initial));

        const request = result.remove('logo');
        unmount();
        await flushPromises();

        expect(fetchMock.mock.calls[0]![1]!.signal!.aborted).toBe(true);
        expect(await request).toBe(false);
    });

    it('reports an expired session without exposing the response body', async () => {
        fetchMock.mockResolvedValueOnce(response({ message: 'internal detail' }, 419));
        const { result } = renderComposable(() => useCompanyAssets(initial));

        expect(await result.remove('logo')).toBe(false);

        expect(result.error.value).toMatch(/session expired/i);
        expect(result.error.value).not.toContain('internal detail');
    });
});
