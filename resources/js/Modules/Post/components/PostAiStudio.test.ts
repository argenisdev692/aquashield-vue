// @vitest-environment jsdom
import '@/test/observers';
import { PiniaColada } from '@pinia/colada';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { requestJson } = vi.hoisted(() => ({
    requestJson: vi.fn<(url: string, options?: unknown) => Promise<unknown>>(),
}));

vi.mock('@/lib/http', () => ({ requestJson }));

import PostAiStudio from './PostAiStudio.vue';

enableAutoUnmount(afterEach);

const provider = (value: string, extra: Record<string, boolean> = {}) => ({
    value,
    label: value,
    is_default: false,
    model: 'model',
    configured: true,
    reserved_for_evaluation: false,
    ...extra,
});

const aiOptions = (providers: ReturnType<typeof provider>[]) => ({
    providers,
    default_provider: 'openai',
    max_iterations: 3,
    image_provider: 'openai',
    image_model: 'image',
    image_size: '1536x1024',
    daily_generations: 5,
    daily_topic_requests: 10,
});

const draft = {
    title: 'Drafted',
    content: '<p>Body</p>',
    provider: 'openai',
    evaluator_provider: 'anthropic',
    iterations_required: 1,
    quality_warning: false,
    quality_warning_message: null,
    image_error: null,
    cover_image_url: null,
    seo_score: 90,
    eeat_score: 80,
    human_writing_index: 70,
    ai_detection_risk: 10,
    optimization_suggestions: [],
};

const finished = {
    data: {
        uuid: 'generation-1',
        status: 'completed',
        label: 'Done',
        progress: 100,
        is_terminal: true,
        iteration: 1,
        max_iterations: 3,
        stage_message: null,
        error_message: null,
        result: draft,
    },
};

beforeEach(() => {
    requestJson.mockReset();
    requestJson.mockResolvedValue(finished);
    document.body.innerHTML = '';
});

const open = async (providers = [provider('openai', { is_default: true })]) => {
    const wrapper = mount(PostAiStudio, {
        attachTo: document.body,
        props: { aiOptions: aiOptions(providers), categoryUuid: 'category-1' },
        global: { plugins: [createPinia(), PiniaColada] },
    });
    await wrapper.get('button').trigger('click');
    await flushPromises();

    return wrapper;
};

const button = (label: string): HTMLButtonElement =>
    [...document.body.querySelectorAll('button')].find(
        (element) => element.textContent?.trim() === label,
    )!;

const type = async (name: string, value: string): Promise<void> => {
    const input = document.body.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await flushPromises();
};

describe('PostAiStudio', () => {
    it('applies a finished draft with its generation reference', async () => {
        const wrapper = await open();

        await type('ai_topic', 'Roof inspections');
        button('Generate draft and cover').click();
        await flushPromises();

        expect(requestJson).toHaveBeenCalledWith('/posts/ai/generate', {
            method: 'POST',
            body: {
                topic: 'Roof inspections',
                angle: null,
                key_trend: null,
                image_mode: 'full',
                provider: 'openai',
            },
        });

        button('Use this draft').click();
        await flushPromises();

        expect(wrapper.emitted('apply')?.[0]).toEqual([draft, 'generation-1']);
    });

    it('blocks generation when the default provider is reserved for review', async () => {
        await open([provider('anthropic', { is_default: true, reserved_for_evaluation: true })]);

        await type('ai_topic', 'Roof inspections');

        expect(document.body.textContent).toContain('is reserved for the independent quality');
        expect(button('Generate draft and cover').disabled).toBe(true);
    });
});
