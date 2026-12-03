// @vitest-environment jsdom
import '@/test/observers';
import type * as Inertia from '@inertiajs/vue3';
import { PiniaColada } from '@pinia/colada';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

const { router, put, transformed, requestJson, page, visitStarted } = vi.hoisted(() => ({
    visitStarted: [] as (() => void)[],
    router: {
        delete: vi.fn<(url: string, options: unknown) => void>(),
        post: vi.fn<(url: string, data: unknown, options: unknown) => void>(),
        visit: vi.fn<(url: string, options: unknown) => void>(),
        reload: vi.fn<(options: unknown) => void>(),
        on: vi.fn<(event: string, handler: () => void) => () => void>(),
    },
    put: vi.fn<(url: string, options: unknown) => void>(),
    transformed: { payload: undefined as unknown },
    requestJson: vi.fn<(url: string, options?: unknown) => Promise<unknown>>(),
    page: { url: '/social-media', props: { flash: {} } },
}));

vi.mock('@inertiajs/vue3', async (importOriginal) => {
    const actual = await importOriginal<typeof Inertia>();

    return {
        ...actual,
        Head: { render: () => null },
        Link: (await import('@/test/inertia')).LinkStub,
        router,
        useForm: (data: Record<string, never>) => {
            const form = actual.useForm(data);

            return Object.assign(form, {
                put,
                transform: (callback: (values: unknown) => unknown) => {
                    transformed.payload = callback(form.data());

                    return form;
                },
            });
        },
        usePage: () => page,
    };
});

vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/http')>()),
    requestJson,
}));

import Create from './Create.vue';
import Edit from './Edit.vue';
import Index from './Index.vue';

enableAutoUnmount(afterEach);
beforeEach(() => {
    vi.clearAllMocks();
    requestJson.mockReset();
    router.on.mockImplementation((event, handler) => {
        if (event === 'start') {
            visitStarted.push(handler);
        }

        return () => undefined;
    });
    window.sessionStorage.clear();
    document.body.innerHTML = '';
    page.url = '/social-media';
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
});

const row = {
    uuid: 'content-1',
    topic: 'Storm season checklist',
    status: 'ready',
    is_suspended: false,
    quality_warning: false,
    all_scores_pass: true,
    funnel_stage: 'tofu',
    language: 'en',
    cover_image_url: null,
    overall_score_avg: 90,
    author_name: 'Aqua Shield',
    published_at: null,
    scheduled_at: null,
    created_at: '2026-12-01T10:00:00+00:00',
};

const idea = (uuid: string, title: string) => ({
    uuid,
    title,
    niche: null,
    angle: null,
    hook: null,
    key_trend: null,
    audience: null,
    platform: null,
    funnel_stage: null,
    business_goal: null,
    source: 'ai',
    updated_at: '2026-12-01T10:00:00+00:00',
});

const indexProps = {
    content: { data: [row], meta: { current_page: 1, last_page: 2, total: 20 } },
    canCreate: true,
    canView: true,
    canDelete: true,
    canRestore: true,
    canPublish: true,
    canExport: true,
    canBulkDelete: true,
    canBulkRestore: true,
};

const render = async (component: Component, props: Record<string, unknown>) => {
    const wrapper = mount(component, {
        attachTo: document.body,
        props,
        global: { plugins: [createPinia(), PiniaColada] },
    });
    await flushPromises();

    return wrapper;
};

const button = (label: string): HTMLButtonElement =>
    [...document.body.querySelectorAll('button')].find(
        (element) =>
            element.getAttribute('aria-label') === label || element.textContent?.trim() === label,
    )!;

const click = async (label: string): Promise<void> => {
    button(label).click();
    await flushPromises();
};

describe('SocialMedia/Index', () => {
    it('publishes only after the confirmation', async () => {
        await render(Index, indexProps);

        await click('Publish Storm season checklist');
        expect(router.post).not.toHaveBeenCalled();
        [...document.body.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')]
            .find((element) => element.textContent?.trim() === 'Publish')!
            .click();
        await flushPromises();

        expect(router.post).toHaveBeenCalledWith(
            '/social-media/content-1/publish',
            { confirm: true },
            expect.anything(),
        );
    });

    it('keeps the applied filters when the page changes', async () => {
        page.url = '/social-media?search=roof&status=ready';
        await render(Index, indexProps);

        await click('Next');

        expect(router.visit.mock.calls[0]![0]).toBe(
            '/social-media?search=roof&status=ready&page=2',
        );
    });

    it('keeps the search usable while the list refreshes in the background', async () => {
        router.reload.mockImplementation((options) => {
            (options as { onStart?: () => void }).onStart?.();
        });
        const wrapper = await render(Index, indexProps);

        // A reload in flight, announced both ways: its own hook and the global event.
        await click('Refresh');
        visitStarted.forEach((handler) => handler());
        await flushPromises();

        expect(router.reload).toHaveBeenCalledOnce();
        expect(wrapper.get<HTMLInputElement>('input[name="search"]').element.disabled).toBe(false);
    });

    it('queues a PDF of the applied view and shows its status', async () => {
        page.url = '/social-media?status=ready';
        requestJson.mockResolvedValue({
            data: { uuid: 'export-1', status: 'completed', download_url: null, error: null },
        });
        const wrapper = await render(Index, indexProps);

        await click('Queue PDF');

        expect(requestJson).toHaveBeenCalledWith('/social-media/exports/pdf', {
            method: 'POST',
            body: { status: 'ready' },
        });
        expect(wrapper.text()).toContain('PDF completed');
        expect(wrapper.find('a[href="/social-media/exports/export-1/download"]').exists()).toBe(
            true,
        );
    });
});

describe('SocialMedia/Create', () => {
    const props = {
        ideas: [idea('idea-1', 'Roof leaks'), idea('idea-2', 'Mold myths')],
        canCreateIdea: true,
        canUpdateIdea: true,
        canDeleteIdea: true,
    };

    it('starts a generation for the selected idea and remembers it', async () => {
        requestJson.mockResolvedValue({
            data: {
                uuid: 'content-1',
                status: 'ready',
                topic: 'Roof leaks',
                quality_warning_message: null,
            },
        });
        const wrapper = await render(Create, props);

        await click('Generate package');

        expect(requestJson).toHaveBeenCalledWith(
            '/social-media/ai/generate-content',
            expect.objectContaining({ method: 'POST' }),
        );
        expect(window.sessionStorage.getItem('social-media:generation-uuid')).toBe('content-1');
        expect(window.sessionStorage.getItem('social-media:generation-idea')).toContain('idea-1');
        expect(wrapper.text()).toContain('All quality scores passed.');
    });

    it('keeps the generation tied to its idea when another is picked meanwhile', async () => {
        let answer: (value: unknown) => void = () => undefined;
        const generation = {
            data: { uuid: 'content-1', status: 'ready', topic: 'Roof leaks' },
        };
        requestJson.mockImplementationOnce(
            () =>
                new Promise((resolve) => {
                    answer = resolve;
                }),
        );
        requestJson.mockResolvedValue(generation);
        await render(Create, props);

        await click('Generate package');
        await click('Use Mold myths');
        // The first request is still running: no second one may be started.
        expect(button('Another generation is running').disabled).toBe(true);
        answer(generation);
        await flushPromises();

        expect(window.sessionStorage.getItem('social-media:generation-idea')).toContain('idea-1');
    });

    it('asks before discarding an edited brief', async () => {
        const wrapper = await render(Create, props);

        await wrapper.get('input[name="topic"]').setValue('Roof leaks, edited');
        await click('Use Mold myths');

        expect(document.body.textContent).toContain('Discard the brief');
        await click('Switch idea');
        expect(wrapper.get<HTMLInputElement>('input[name="topic"]').element.value).toBe(
            'Mold myths',
        );
    });
});

describe('SocialMedia/Edit', () => {
    const content = {
        uuid: 'content-1',
        topic: 'Storm season checklist',
        status: 'ready',
        is_suspended: false,
        headline: 'Headline',
        body: 'Body',
        call_to_action: 'Call us',
        hashtags: [],
        scheduled_at: null,
        published_at: null,
        created_at: '2026-12-01T10:00:00+00:00',
        platforms: [
            {
                platform: 'twitter',
                adapted_content: 'Short',
                hashtags: [],
                is_thread: false,
                thread_tweets: [],
                image_url: null,
            },
        ],
        scores: null,
        all_scores_pass: false,
        overall_score_avg: null,
        quality_warning_message: null,
        cover_image_url: null,
        cover_image_prompt: null,
        provider: 'openai',
        language: 'en',
        funnel_stage: 'tofu',
    };
    const props = {
        content,
        canUpdate: true,
        canDelete: true,
        canRestore: true,
        canPublish: true,
    };

    it('saves the edited platform copy and blocks publishing while dirty', async () => {
        const wrapper = await render(Edit, props);

        await wrapper.get('textarea[name="platforms.0.adapted_content"]').setValue('Shorter copy');
        expect(button('Publish').disabled).toBe(true);
        await wrapper.get('form').trigger('submit');

        expect(transformed.payload).toMatchObject({
            scheduled_at: null,
            platforms: [expect.objectContaining({ adapted_content: 'Shorter copy' })],
        });
        expect(put).toHaveBeenCalledWith('/social-media/content-1', { preserveScroll: true });
    });
});
