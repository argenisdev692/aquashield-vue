// @vitest-environment jsdom
import { renderComposable } from '@/test/composable';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const webauthn = vi.hoisted(() => ({ supported: true }));

vi.mock('@/lib/webauthn', () => ({
    isWebAuthnSupported: () => webauthn.supported,
    parseVerificationOptions: () => ({ challenge: new Uint8Array(), rpId: 'localhost' }),
    serialiseAssertion: () => ({}),
}));

vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/http')>()),
    xsrfToken: () => 'test-token',
}));

import { usePasskeyLogin } from './usePasskeyLogin';

type MockResponse = {
    ok: boolean;
    status: number;
    redirected?: boolean;
    url?: string;
    json: () => Promise<unknown>;
};

const fetchMock = vi.fn<() => Promise<MockResponse>>();

beforeEach(() => {
    webauthn.supported = true;
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('usePasskeyLogin', () => {
    it('reports a throttled challenge and clears the pending state', async () => {
        fetchMock.mockResolvedValueOnce({ ok: false, status: 429, json: async () => null });
        const { result } = renderComposable(() => usePasskeyLogin());

        await expect(result.signIn()).resolves.toBeNull();

        expect(result.error.value).toBe('Too many attempts. Wait a minute and try again.');
        expect(result.authenticating.value).toBe(false);
    });

    it('does not treat a followed redirect as a challenge', async () => {
        // The `guest` middleware redirects a tab that signed in elsewhere.
        fetchMock.mockResolvedValueOnce({
            ok: true,
            status: 200,
            redirected: true,
            url: 'http://localhost/dashboard',
            json: async () => null,
        });
        const { result } = renderComposable(() => usePasskeyLogin());

        await expect(result.signIn()).resolves.toBeNull();

        expect(result.error.value).toBe('Your session expired. Reload the page and sign in again.');
    });

    it('does not start conditional UI when the browser has no WebAuthn', async () => {
        webauthn.supported = false;
        const { result } = renderComposable(() => usePasskeyLogin());

        await expect(result.startAutofill()).resolves.toBeNull();
        expect(fetchMock).not.toHaveBeenCalled();
    });
});
