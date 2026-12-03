// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { requestJson } from './http';
import { isTransientFailure } from './query-retry';

afterEach(() => {
    vi.unstubAllGlobals();
});

const answer = (response: Partial<Response>) =>
    vi.stubGlobal('fetch', () => Promise.resolve(response));

const failureOf = (promise: Promise<unknown>): Promise<unknown> =>
    promise.then(
        () => null,
        (error: unknown) => error,
    );

describe('requestJson failures', () => {
    it('reports a redirect to sign-in as an expired session, which is not retried', async () => {
        answer({ status: 200, ok: true, redirected: true, url: 'https://app.test/login' });

        const error = await failureOf(requestJson('/leads'));

        expect(error).toMatchObject({ status: 401 });
        expect(isTransientFailure(error)).toBe(false);
    });

    it('treats a dropped network as worth retrying', async () => {
        vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));

        expect(isTransientFailure(await failureOf(requestJson('/leads')))).toBe(true);
    });

    it('treats a timeout as worth retrying', async () => {
        vi.stubGlobal('fetch', () => Promise.reject(new DOMException('too slow', 'TimeoutError')));

        const error = await failureOf(requestJson('/leads'));

        expect(error).toMatchObject({ status: 0 });
        expect(isTransientFailure(error)).toBe(true);
    });
});
