// @vitest-environment jsdom
import { renderComposable } from '@/test/composable';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { requestJson, reload } = vi.hoisted(() => ({
    requestJson: vi.fn<(path: string, options?: { method?: string }) => Promise<unknown>>(),
    reload: vi.fn<(options: { only: string[] }) => void>(),
}));

vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/http')>()),
    requestJson,
}));
vi.mock('@inertiajs/vue3', () => ({ router: { reload } }));
vi.mock('@/lib/webauthn', () => ({
    isWebAuthnSupported: () => true,
    parseRegistrationOptions: () => ({}),
    parseVerificationOptions: () => ({}),
    serialiseAttestation: () => ({ id: 'new' }),
    serialiseAssertion: () => ({ id: 'used' }),
}));

import { PasswordConfirmationRequiredError } from '@/lib/http';
import { usePasskeys } from './usePasskeys';

class Credential {}
const create = vi.fn<() => Promise<Credential | null>>();
const get = vi.fn<() => Promise<Credential | null>>();

beforeEach(() => {
    requestJson.mockReset().mockResolvedValue({});
    reload.mockReset();
    create.mockReset().mockResolvedValue(new Credential());
    get.mockReset().mockResolvedValue(new Credential());
    vi.stubGlobal('PublicKeyCredential', Credential);
    Object.defineProperty(navigator, 'credentials', {
        configurable: true,
        value: { create, get },
    });
});
afterEach(() => vi.unstubAllGlobals());

const run = () => renderComposable(() => usePasskeys()).result;

describe('usePasskeys', () => {
    it('registers the credential and reloads only the passkey props', async () => {
        const passkeys = run();

        await passkeys.add('Work laptop');

        expect(requestJson).toHaveBeenLastCalledWith(
            '/user/passkeys',
            expect.objectContaining({
                method: 'POST',
                body: { name: 'Work laptop', credential: { id: 'new' } },
            }),
        );
        expect(reload).toHaveBeenCalledWith({
            only: ['passkeys', 'passkeysCount', 'passkeyPrompt', 'flash'],
        });
        expect(passkeys.adding.value).toBe(false);
    });

    it('asks for the password when the gate has expired', async () => {
        requestJson.mockRejectedValue(new PasswordConfirmationRequiredError());
        const passkeys = run();

        await expect(passkeys.remove('uuid-1')).rejects.toMatchObject({
            code: 'password-required',
        });
        expect(reload).not.toHaveBeenCalled();
        expect(passkeys.removingId.value).toBeNull();
    });

    it('treats a dismissed prompt as a cancellation and stores nothing', async () => {
        create.mockRejectedValue(new DOMException('dismissed', 'NotAllowedError'));
        const passkeys = run();

        await expect(passkeys.add('Work laptop')).rejects.toMatchObject({ code: 'cancelled' });
        expect(requestJson).toHaveBeenCalledTimes(1);
    });

    it('confirms the gate with an assertion', async () => {
        const passkeys = run();

        await passkeys.confirmWithPasskey();

        expect(requestJson).toHaveBeenLastCalledWith(
            '/passkeys/confirm',
            expect.objectContaining({ method: 'POST', body: { credential: { id: 'used' } } }),
        );
        expect(passkeys.confirming.value).toBe(false);
    });
});
