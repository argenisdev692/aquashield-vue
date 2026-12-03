// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderComposable } from '@/test/composable';

vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/http')>()),
    xsrfToken: () => 'test-token',
}));

import { useEmailCodeLogin } from './useEmailCodeLogin';

type MockResponse = { ok: boolean; status: number; json: () => Promise<unknown> };

const jsonResponse = (payload: unknown, status = 200): MockResponse => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload,
});

const fetchMock = vi.fn<() => Promise<MockResponse>>();
const render = () => renderComposable(() => useEmailCodeLogin()).result;

beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => vi.unstubAllGlobals());

describe('useEmailCodeLogin', () => {
    it('moves to the code step after a successful send', async () => {
        fetchMock.mockResolvedValueOnce(jsonResponse({ message: 'sent' }, 202));
        const login = render();

        await login.send('ada@example.com');

        expect(login.step.value).toBe('code');
        expect(login.email.value).toBe('ada@example.com');
        expect(login.sending.value).toBe(false);
        expect(fetchMock).toHaveBeenCalledWith(
            '/login/otp',
            expect.objectContaining({ method: 'POST' }),
        );
    });

    it('surfaces the first field error from a 422 verify', async () => {
        fetchMock.mockResolvedValueOnce(
            jsonResponse({ errors: { code: ['That code is invalid or has expired.'] } }, 422),
        );
        const login = render();

        await login.verify('000000');

        expect(login.error.value).toBe('That code is invalid or has expired.');
        expect(login.verifying.value).toBe(false);
    });

    it('returns the redirect payload from a successful verify', async () => {
        fetchMock.mockResolvedValueOnce(
            jsonResponse({ redirect: '/dashboard', two_factor: false }),
        );

        await expect(render().verify('123456')).resolves.toEqual({
            redirect: '/dashboard',
            two_factor: false,
        });
    });

    it('drops a response that was superseded by a reset', async () => {
        fetchMock.mockResolvedValueOnce(jsonResponse({ message: 'sent' }, 202));
        const login = render();

        const pending = login.send('ada@example.com');
        login.reset();

        await expect(pending).resolves.toBe(false);
        expect(login.step.value).toBe('email');
        expect(login.sending.value).toBe(false);
    });
});
