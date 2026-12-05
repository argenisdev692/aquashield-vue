// @vitest-environment jsdom
import { PiniaColada } from '@pinia/colada';
import { PiniaColadaAutoRefetch } from '@pinia/colada-plugin-auto-refetch';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Plugin } from 'vue';
import { renderComposable } from '@/test/composable';
import type { CampaignStatus } from '../types';

const { requestJson } = vi.hoisted(() => ({
    requestJson: vi.fn<(path: string) => Promise<unknown>>(),
}));

vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/http')>()),
    requestJson,
}));

import { HttpRequestError } from '@/lib/http';

import {
    CAMPAIGN_STATUS_ACTIVE_POLL_INTERVAL_MS,
    CAMPAIGN_STATUS_POLL_INTERVAL_MS,
    campaignStatusPollInterval,
    useCampaignStatus,
} from './useCampaignStatus';

const colada: Plugin = {
    install: (app) => app.use(PiniaColada, { plugins: [PiniaColadaAutoRefetch()] }),
};

beforeEach(() => {
    vi.useFakeTimers();
    requestJson.mockReset();
});

afterEach(() => {
    vi.useRealTimers();
});

describe('campaign status polling', () => {
    it.each<CampaignStatus>([
        'script_generating',
        'assets_generating',
        'video_generation_pending',
        'video_generating',
        'assembly_pending',
        'assembling',
    ])('polls %s quickly while a worker can be running', (status) => {
        expect(campaignStatusPollInterval(status, false)).toBe(
            CAMPAIGN_STATUS_ACTIVE_POLL_INTERVAL_MS,
        );
    });

    it.each<CampaignStatus>(['draft', 'script_review', 'completed', 'failed', 'scheduled'])(
        'keeps a slow heartbeat for %s',
        (status) => {
            expect(campaignStatusPollInterval(status, false)).toBe(
                CAMPAIGN_STATUS_POLL_INTERVAL_MS,
            );
        },
    );

    it('stops polling after a refusal', () => {
        expect(campaignStatusPollInterval('assets_generating', true)).toBe(false);
    });

    it('asks again on its own and reports the new status', async () => {
        requestJson
            .mockResolvedValueOnce({ data: { status: 'assets_generating' } })
            .mockResolvedValue({ data: { status: 'assets_review' } });
        const { result, unmount } = renderComposable(
            () => useCampaignStatus('campaign-1', 'script_approved'),
            [createPinia(), colada],
        );

        await vi.advanceTimersByTimeAsync(0);
        expect(result.status.value).toBe('assets_generating');
        await vi.advanceTimersByTimeAsync(CAMPAIGN_STATUS_ACTIVE_POLL_INTERVAL_MS);

        expect(result.status.value).toBe('assets_review');
        expect(requestJson).toHaveBeenCalledWith('/campaigns/ai/campaign-1/status', {
            signal: expect.any(AbortSignal),
        });
        unmount();
    });

    it.each([
        ['keeps polling after a server fault', 502, 'assets_review'],
        ['stops polling after a refusal', 429, 'assets_generating'],
    ] as const)('%s', async (_name, status, expected) => {
        requestJson
            .mockResolvedValueOnce({ data: { status: 'assets_generating' } })
            .mockRejectedValueOnce(new HttpRequestError('failed', status))
            .mockResolvedValue({ data: { status: 'assets_review' } });
        const { result, unmount } = renderComposable(
            () => useCampaignStatus('campaign-2', 'assets_generating'),
            [createPinia(), colada],
        );

        await vi.advanceTimersByTimeAsync(0);
        await vi.advanceTimersByTimeAsync(CAMPAIGN_STATUS_ACTIVE_POLL_INTERVAL_MS);
        expect(result.failed.value).toBe(true);

        await vi.advanceTimersByTimeAsync(CAMPAIGN_STATUS_ACTIVE_POLL_INTERVAL_MS * 4);

        expect(result.status.value).toBe(expected);
        unmount();
    });
});
