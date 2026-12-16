// @vitest-environment jsdom
import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, shallowRef } from 'vue';
import { renderComposable } from '@/test/composable';

const { requestJson, reload } = vi.hoisted(() => ({
    requestJson: vi.fn<(path: string, options?: { method?: string }) => Promise<unknown>>(),
    reload: vi.fn<() => void>(),
}));

vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/http')>()),
    requestJson,
}));
vi.mock('@inertiajs/vue3', () => ({ router: { reload } }));

import { HttpRequestError } from '@/lib/http';
import { useTwoFactorSettings } from './useTwoFactorSettings';

const mounted: (() => void)[] = [];
const run = (enabled = shallowRef(true), confirmed = shallowRef(true)) => {
    const { result, unmount } = renderComposable(() =>
        useTwoFactorSettings({ enabled, confirmed }),
    );
    mounted.push(unmount);

    return result;
};

const CODES = '/user/two-factor-recovery-codes';

beforeEach(() => {
    requestJson.mockReset();
    reload.mockReset();
});
afterEach(() => mounted.splice(0).forEach((unmount) => unmount()));

describe('useTwoFactorSettings', () => {
    it('does not resolve a regeneration until the new codes are loaded', async () => {
        requestJson.mockImplementation((path, options) =>
            Promise.resolve(path === CODES && options?.method !== 'POST' ? ['new-1'] : null),
        );
        const twoFactor = run();

        await twoFactor.regenerateRecoveryCodes();

        expect(twoFactor.recoveryCodes.value).toEqual(['new-1']);
        expect(twoFactor.actionPending.value).toBe(false);
    });

    it('rejects a failed read and never keeps the revoked codes on screen', async () => {
        requestJson.mockResolvedValueOnce(['old-1']);
        const twoFactor = run();
        await twoFactor.loadRecoveryCodes();
        requestJson.mockImplementation((_path, options) =>
            options?.method === 'POST'
                ? Promise.resolve(null)
                : Promise.reject(new HttpRequestError('read failed', 500)),
        );

        await expect(twoFactor.regenerateRecoveryCodes()).rejects.toThrow('read failed');
        expect(twoFactor.recoveryCodes.value).toBeNull();
    });

    it('loads the QR only during setup and forgets it once confirmed', async () => {
        requestJson.mockResolvedValue({ svg: '<svg></svg>' });
        const enabled = shallowRef(false);
        const confirmed = shallowRef(false);
        const twoFactor = run(enabled, confirmed);

        expect(requestJson).not.toHaveBeenCalled();

        enabled.value = true;
        await flushPromises();
        expect(twoFactor.qrDataUrl.value).toMatch(/^data:image\/svg\+xml;base64,/);

        confirmed.value = true;
        await nextTick();
        expect(twoFactor.qrDataUrl.value).toBeNull();
    });

    it('reads the setup key on request and forgets it once confirmed', async () => {
        requestJson.mockImplementation((path) =>
            Promise.resolve(
                path === '/user/two-factor-secret-key'
                    ? { secretKey: 'JBSWY3DPEHPK3PXP' }
                    : { svg: '<svg></svg>' },
            ),
        );
        const confirmed = shallowRef(false);
        const twoFactor = run(shallowRef(true), confirmed);

        expect(twoFactor.setupKey.value).toBeNull();
        await twoFactor.loadSetupKey();
        expect(twoFactor.setupKey.value).toBe('JBSWY3DPEHPK3PXP');

        confirmed.value = true;
        await nextTick();
        expect(twoFactor.setupKey.value).toBeNull();
    });

    it('forgets the recovery codes when two-factor is turned off', async () => {
        requestJson.mockResolvedValueOnce(['code-1']);
        const enabled = shallowRef(true);
        const twoFactor = run(enabled);
        await twoFactor.loadRecoveryCodes();

        enabled.value = false;
        await nextTick();

        expect(twoFactor.recoveryCodes.value).toBeNull();
    });

    it('refuses a second write while one is in flight', async () => {
        let release: () => void = () => undefined;
        requestJson.mockReturnValue(new Promise((resolve) => (release = () => resolve(null))));
        const twoFactor = run();

        const first = twoFactor.enable();
        await expect(twoFactor.enable()).rejects.toThrow(/in progress/);
        release();
        await first;

        expect(requestJson).toHaveBeenCalledTimes(1);
        expect(reload).toHaveBeenCalledTimes(1);
    });
});
