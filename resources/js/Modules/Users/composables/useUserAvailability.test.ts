// @vitest-environment jsdom
import { PiniaColada } from '@pinia/colada';
import { flushPromises } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { shallowRef } from 'vue';
import { renderComposable } from '@/test/composable';

const { requestJson } = vi.hoisted(() => ({
    requestJson: vi.fn<(url: string, options?: { signal?: AbortSignal }) => Promise<unknown>>(),
}));

vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/http')>()),
    requestJson,
}));

import { useUserAvailability } from './useUserAvailability';

const mounted: (() => void)[] = [];
const run = <T>(composable: () => T): T => {
    const { result, unmount } = renderComposable(composable, [createPinia(), PiniaColada]);
    mounted.push(unmount);

    return result;
};

const settle = async (): Promise<void> => {
    await vi.advanceTimersByTimeAsync(500);
    await flushPromises();
};

beforeEach(() => {
    vi.useFakeTimers();
    requestJson.mockReset();
    requestJson.mockResolvedValue({ available: true, message: 'Email is available.' });
});
afterEach(() => {
    mounted.splice(0).forEach((unmount) => unmount());
    vi.useRealTimers();
});

describe('useUserAvailability', () => {
    it('probes a valid value once, normalised, with an abort signal', async () => {
        const result = run(() => useUserAvailability('email', ' ana@gmail.com '));
        await settle();

        expect(result.value).toEqual({ state: 'available', message: 'Email is available.' });
        expect(requestJson).toHaveBeenCalledTimes(1);
        expect(requestJson.mock.calls[0]![0]).toBe(
            '/users/availability?field=email&value=ana%40gmail.com',
        );
        expect(requestJson.mock.calls[0]![1]!.signal).toBeInstanceOf(AbortSignal);
    });

    it('debounces typing and never answers for the previous word', async () => {
        const value = shallowRef('ana@gmail.com');
        const result = run(() => useUserAvailability('email', value));
        await settle();

        value.value = 'bea@gmail.co';
        await vi.advanceTimersByTimeAsync(100);
        value.value = 'bea@gmail.com';
        await vi.advanceTimersByTimeAsync(100);

        expect(result.value.state).toBe('idle');
        await settle();
        expect(requestJson).toHaveBeenCalledTimes(2);
    });

    it('reports a reserved username without a request', async () => {
        const result = run(() => useUserAvailability('username', 'admin'));
        await settle();

        expect(result.value.state).toBe('unavailable');
        expect(result.value.message).toMatch(/reserved/i);
        expect(requestJson).not.toHaveBeenCalled();
    });

    it('stays idle for an invalid email or a disabled probe', async () => {
        const invalid = run(() => useUserAvailability('email', 'not-an-email'));
        const unchanged = run(() => useUserAvailability('email', 'ana@gmail.com', 'uuid-1', false));
        await settle();

        expect(invalid.value).toEqual({ state: 'idle', message: '' });
        expect(unchanged.value).toEqual({ state: 'idle', message: '' });
        expect(requestJson).not.toHaveBeenCalled();
    });

    it('surfaces a failed probe as an error state', async () => {
        requestJson.mockRejectedValue(new Error('network'));
        const result = run(() => useUserAvailability('email', 'ana@gmail.com'));
        await settle();

        expect(result.value.state).toBe('error');
        expect(result.value.message).toMatch(/Could not verify/);
    });
});
