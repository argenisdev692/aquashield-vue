// @vitest-environment jsdom
import '@/test/observers';
import type * as Inertia from '@inertiajs/vue3';
import { PiniaColada } from '@pinia/colada';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';
import type { CampaignIndexRow, CampaignRow, CampaignScene } from '@/Modules/Campaigns/types';

const { router, requestJson } = vi.hoisted(() => ({
    router: {
        get: vi.fn<(url: string, data: unknown, options: unknown) => void>(),
        post: vi.fn<(url: string, data: unknown, options: unknown) => void>(),
        put: vi.fn<(url: string, data: unknown, options: unknown) => void>(),
        delete: vi.fn<(url: string, options: unknown) => void>(),
        visit: vi.fn<(url: string) => void>(),
        reload: vi.fn<() => void>(),
        on: () => () => undefined,
    },
    requestJson: vi.fn<(url: string) => Promise<unknown>>(),
}));

vi.mock('@inertiajs/vue3', async (importOriginal) => ({
    ...(await importOriginal<typeof Inertia>()),
    Head: { render: () => null },
    Link: (await import('@/test/inertia')).LinkStub,
    router,
    usePage: () => ({ url: '/campaigns', props: { flash: {}, authPermissions: [] } }),
}));

vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/http')>()),
    requestJson,
}));

import Index from './Index.vue';
import Studio from './Studio.vue';

enableAutoUnmount(afterEach);
beforeEach(() => {
    vi.clearAllMocks();
    document.body.innerHTML = '';
    requestJson.mockResolvedValue({ data: { status: 'script_review' } });
});

const render = async (component: Component, props: Record<string, unknown>) => {
    const wrapper = mount(component, {
        attachTo: document.body,
        props,
        global: { plugins: [createPinia(), PiniaColada] },
    });
    await flushPromises();

    return wrapper;
};

const row: CampaignIndexRow = {
    uuid: 'campaign-1',
    status: 'script_review',
    topic: 'Storm and hail damage — Houston',
    headline: null,
    funnelStage: 'tofu',
    platform: 'both',
    overallScoreAvg: null,
    qualityWarning: false,
    coverImageUrl: null,
    creatorName: 'Aqua Shield',
    createdAt: null,
    deletedAt: null,
};

const paginator = (data: CampaignIndexRow[], lastPage = 3) => ({
    data,
    current_page: 2,
    last_page: lastPage,
    total: data.length === 0 ? 0 : 31,
    links: [
        { url: '/campaigns?page=1', label: '&laquo; Previous', active: false },
        { url: '/campaigns?page=3', label: 'Next &raquo;', active: false },
    ],
});

const campaign: CampaignRow = {
    uuid: 'campaign-1',
    status: 'script_review',
    topic: 'Storm and hail damage — Houston',
    brief: 'Brief',
    service: null,
    offer: null,
    additionalInstructions: null,
    aspectRatio: '9:16',
    targetDuration: 30,
    voiceId: null,
    headline: 'A storm hit your roof',
    primaryText: 'Primary',
    description: null,
    callToAction: 'GET_QUOTE',
    hashtags: [],
    leadFormQuestions: [],
    funnelStage: 'tofu',
    platform: 'both',
    adFormat: 'reel',
    language: 'es',
    provider: 'openai',
    scriptVersion: 2,
    approvedScriptVersion: null,
    approvedStoryboardVersion: null,
    approvedAt: null,
    videoApprovedAt: null,
    scheduledAt: null,
    estimatedCostMinor: 0,
    spentCostMinor: 0,
    qualityWarning: false,
    qualityWarningMessage: null,
    overallScoreAvg: null,
    coverImageUrl: null,
    creatorName: null,
    createdAt: null,
    deletedAt: null,
};

const scene: CampaignScene = {
    uuid: 'scene-1',
    campaignUuid: 'campaign-1',
    sceneNumber: 1,
    startTime: 0,
    endTime: 5,
    duration: 5,
    voiceover: 'Hello',
    visualDescription: 'Roof',
    imagePrompt: 'Roof',
    videoPrompt: 'Roof',
    onScreenText: null,
    transition: 'cut',
    status: 'pending',
    image: null,
    voiceoverAsset: null,
    video: null,
};

const studioProps = {
    campaign,
    scenes: [scene],
    assets: [],
    tasks: [],
    estimate: {
        scene_count: 1,
        total_seconds: 5,
        model: 'kling',
        resolution: '1080p',
        estimated_cost_minor: 250,
        hash: 'abc',
    },
    can: {
        edit: true,
        approve: true,
        assets: true,
        video: true,
        assemble: true,
        publish: true,
    },
};

describe('Campaigns/Index', () => {
    it('renders the headline fallback and real pagination links', async () => {
        const wrapper = await render(Index, {
            campaigns: paginator([row]),
            filters: { search: null, status: null },
        });

        expect(wrapper.text()).toContain('The script is still being prepared.');
        expect(wrapper.get('a[aria-label="Previous page"]').attributes('href')).toBe(
            '/campaigns?page=1',
        );
    });

    it('distinguishes an empty filter result and clears the filters', async () => {
        const wrapper = await render(Index, {
            campaigns: paginator([], 1),
            filters: { search: 'roof', status: null },
        });

        expect(wrapper.text()).toContain('No campaigns match these filters');
        await wrapper
            .findAll('button')
            .find((button) => button.text() === 'Clear filters')!
            .trigger('click');

        expect(router.get).toHaveBeenCalledWith('/campaigns', {}, expect.anything());
    });
});

describe('Campaigns/Studio', () => {
    it('approves through Gate 1 and offers no video step before approval', async () => {
        const wrapper = await render(Studio, studioProps);

        expect(wrapper.text()).not.toContain('Generate Video Clips');
        await wrapper
            .findAll('button')
            .find((button) => button.text() === 'Approve script & storyboard')!
            .trigger('click');

        expect(router.post).toHaveBeenCalledWith(
            '/campaigns/campaign-1/approve',
            { confirm: 1 },
            expect.objectContaining({ preserveScroll: true }),
        );
    });

    it('shows regenerated copy on an untouched form', async () => {
        const wrapper = await render(Studio, studioProps);

        await wrapper.setProps({
            campaign: { ...campaign, headline: 'New headline', scriptVersion: 3 },
        });
        await flushPromises();

        const input = wrapper.get<HTMLInputElement>('input[name="copy-headline-campaign-1"]');
        expect(input.element.value).toBe('New headline');
    });
});
