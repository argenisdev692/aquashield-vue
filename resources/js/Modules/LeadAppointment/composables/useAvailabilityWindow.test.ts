// @vitest-environment jsdom
import { PiniaColada } from '@pinia/colada';
import { flushPromises } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderComposable } from '@/test/composable';

/*
 * A day this client cannot read must fail the read: a day silently dropped from
 * the grid would look closed.
 */
const { requestJson } = vi.hoisted(() => ({
    requestJson: vi.fn<(path: string) => Promise<unknown>>(),
}));

vi.mock('@/lib/http', () => ({ requestJson }));

import { useAvailabilityWindow } from './useAvailabilityWindow';

const day = (date: string) => ({
    date,
    is_open: true,
    source: 'company_rule',
    reason: null,
    windows: [{ start: '09:00', end: '17:00' }],
});

const read = async (from = '2026-11-01', to = '2026-11-30', region: string | null = null) => {
    const { result } = renderComposable(
        () => useAvailabilityWindow(from, to, region),
        [createPinia(), PiniaColada],
    );
    await flushPromises();

    return result;
};

beforeEach(() => {
    requestJson.mockReset();
});

describe('useAvailabilityWindow', () => {
    it('returns the resolved days of the window', async () => {
        requestJson.mockResolvedValueOnce({ data: [day('2026-11-02'), day('2026-11-03')] });

        const result = await read();

        expect(result.days.value).toHaveLength(2);
        expect(requestJson.mock.calls[0]![0]).toContain('/availability/calendar?from=2026-11-01');
    });

    it.each([
        ['a malformed envelope', { days: [] }],
        ['one unreadable day', { data: [day('2026-11-02'), { date: '2026-11-03' }] }],
    ])('surfaces %s as an error, not as a shorter month', async (_label, payload) => {
        requestJson.mockResolvedValueOnce(payload);

        const result = await read();

        expect(result.isError.value).toBe(true);
        expect(result.days.value).toEqual([]);
    });

    it('forwards the region when one is given', async () => {
        requestJson.mockResolvedValueOnce({ data: [] });

        await read('2026-11-01', '2026-11-30', 'dallas');

        expect(requestJson.mock.calls[0]![0]).toContain('region=dallas');
    });

    it('does not fetch before both bounds exist', async () => {
        await read('', '');

        expect(requestJson).not.toHaveBeenCalled();
    });
});
