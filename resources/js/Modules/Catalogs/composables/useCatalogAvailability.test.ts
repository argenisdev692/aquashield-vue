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

import { useCatalogAvailability } from './useCatalogAvailability';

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
    requestJson.mockResolvedValue({
        available: true,
        blocking: false,
        message: 'Name is available.',
    });
});
afterEach(() => {
    mounted.splice(0).forEach((unmount) => unmount());
    vi.useRealTimers();
});

describe('useCatalogAvailability', () => {
    it('probes once, trimmed, ignoring the record being edited', async () => {
        const result = run(() =>
            useCatalogAvailability('insurance-companies', 'name', ' Openly ', 'uuid-1'),
        );
        await settle();

        expect(result.value).toEqual({ state: 'available', message: 'Name is available.' });
        expect(requestJson).toHaveBeenCalledTimes(1);
        expect(requestJson.mock.calls[0]![0]).toBe(
            '/insurance-companies/availability?field=name&value=Openly&ignore_uuid=uuid-1',
        );
        expect(requestJson.mock.calls[0]![1]!.signal).toBeInstanceOf(AbortSignal);
    });

    it('debounces typing and never answers for the previous word', async () => {
        const value = shallowRef('Open');
        const result = run(() => useCatalogAvailability('insurance-companies', 'name', value));
        await settle();

        value.value = 'Openl';
        await vi.advanceTimersByTimeAsync(100);
        value.value = 'Openly';
        await vi.advanceTimersByTimeAsync(100);

        expect(result.value.state).toBe('idle');
        await settle();
        expect(requestJson).toHaveBeenCalledTimes(2);
    });

    it('separates a blocking name from a phone warning', async () => {
        requestJson.mockResolvedValueOnce({ available: false, blocking: true, message: 'In use.' });
        const name = run(() => useCatalogAvailability('type-damages', 'name', 'Roof'));
        await settle();

        requestJson.mockResolvedValueOnce({
            available: false,
            blocking: false,
            message: 'Shared.',
        });
        const phone = run(() =>
            useCatalogAvailability('public-companies', 'phone', '(888) 735-4611'),
        );
        await settle();

        expect(name.value).toEqual({ state: 'taken', message: 'In use.' });
        expect(phone.value).toEqual({ state: 'warning', message: 'Shared.' });
    });

    it('stays idle for a half-typed phone or a disabled probe', async () => {
        const partial = run(() => useCatalogAvailability('public-companies', 'phone', '888 735'));
        const unchanged = run(() =>
            useCatalogAvailability('public-companies', 'name', 'Openly', null, false),
        );
        await settle();

        expect(partial.value).toEqual({ state: 'idle', message: '' });
        expect(unchanged.value).toEqual({ state: 'idle', message: '' });
        expect(requestJson).not.toHaveBeenCalled();
    });

    it('surfaces a failed or malformed probe as an error state', async () => {
        requestJson.mockResolvedValue({ available: true });
        const result = run(() => useCatalogAvailability('type-damages', 'name', 'Roof'));
        await settle();

        expect(result.value.state).toBe('error');
        expect(result.value.message).toMatch(/Could not verify/);
    });
});
