import { beforeEach, describe, expect, it, vi } from 'vitest';

const { requestJson } = vi.hoisted(() => ({
    requestJson: vi.fn<(path: string, options?: { method?: string }) => Promise<unknown>>(),
}));

vi.mock('@/lib/http', () => ({ requestJson }));

import { usePasskeyPrompt } from './usePasskeyPrompt';

beforeEach(() => {
    requestJson.mockReset();
});

describe('usePasskeyPrompt', () => {
    it('hides the prompt once the dismissal is recorded', async () => {
        requestJson.mockResolvedValue(null);
        const prompt = usePasskeyPrompt();

        await prompt.dismiss();

        expect(prompt.visible.value).toBe(false);
    });

    it('keeps the prompt, and says why, when it could not be recorded', async () => {
        requestJson.mockRejectedValue(new Error('offline'));
        const prompt = usePasskeyPrompt();

        await prompt.dismiss();

        expect(prompt.visible.value).toBe(true);
        expect(prompt.error.value).not.toBeNull();
        expect(prompt.pending.value).toBe(false);
    });
});
