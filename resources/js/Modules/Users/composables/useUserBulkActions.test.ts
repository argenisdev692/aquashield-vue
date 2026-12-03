// @vitest-environment jsdom
import { flushPromises } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The bulk endpoints answer with a summary, and that summary is the result:
 * no control may pretend a protected row was changed.
 */
const { reload, requestJson } = vi.hoisted(() => ({
    reload: vi.fn<(options: { onFinish?: () => void }) => void>(),
    requestJson: vi.fn<() => Promise<unknown>>(),
}));

vi.mock('@inertiajs/vue3', () => ({ router: { reload, on: () => () => undefined } }));
vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/http')>()),
    requestJson,
}));

import { useUserBulkActions, type BulkFeedback } from './useUserBulkActions';

const runDelete = async (payload: unknown): Promise<BulkFeedback> => {
    requestJson.mockResolvedValueOnce(payload);
    const onFeedback = vi.fn<(feedback: BulkFeedback) => void>();

    useUserBulkActions({ onFeedback }).deleteRows([{ uuid: 'a' }, { uuid: 'b' }]);
    await flushPromises();

    return onFeedback.mock.calls[0]![0];
};

beforeEach(() => {
    requestJson.mockReset();
    reload.mockReset();
});

describe('useUserBulkActions', () => {
    it('reports an error instead of inventing a success for an unknown body', async () => {
        const feedback = await runDelete({ ok: true });

        expect(feedback.tone).toBe('error');
        expect(feedback.message).toMatch(/did not confirm/i);
        expect(reload).toHaveBeenCalledTimes(1);
    });

    it('reports the confirmed summary', async () => {
        expect(await runDelete({ updated: 2, skipped: [] })).toEqual({
            tone: 'success',
            message: '2 accounts deleted.',
        });
    });

    it('reports a partial result and a result with nothing updated', async () => {
        const partial = await runDelete({
            updated: 1,
            skipped: [{ uuid: 'b', reason: 'Protected account' }],
        });
        expect(partial.message).toContain('1 account deleted.');
        expect(partial.message).toContain('1 skipped — Protected account');

        const none = await runDelete({
            updated: 0,
            skipped: [{ uuid: 'a', reason: 'Protected account' }],
        });
        expect(none.tone).toBe('error');
        expect(none.message).toContain('No accounts were deleted.');
    });

    it('does not call the endpoint for an empty selection', async () => {
        useUserBulkActions().deleteRows([]);
        await flushPromises();

        expect(requestJson).not.toHaveBeenCalled();
    });

    it('keeps processing until the reload finishes and ignores a double dispatch', async () => {
        requestJson.mockResolvedValueOnce({ updated: 1, skipped: [] });
        const bulk = useUserBulkActions();

        bulk.deleteRows([{ uuid: 'a' }]);
        bulk.deleteRows([{ uuid: 'a' }]);
        await flushPromises();

        expect(requestJson).toHaveBeenCalledTimes(1);
        expect(bulk.processing.value).toBe(true);

        reload.mock.calls[0]![0].onFinish?.();

        expect(bulk.processing.value).toBe(false);
    });
});
