// @vitest-environment jsdom
import { propOf } from '@/test/props';
import '@/test/observers';
import type * as Inertia from '@inertiajs/vue3';
import { PiniaColada } from '@pinia/colada';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';
import DataTableKit from '@/Components/DataTable/DataTableKit.vue';
import DataTableRowActions from '@/Components/DataTable/DataTableRowActions.vue';

const { router, post, put, transformed } = vi.hoisted(() => ({
    router: {
        delete: vi.fn<(url: string, options: unknown) => void>(),
        post: vi.fn<(url: string, data: unknown, options: unknown) => void>(),
        patch: vi.fn<(url: string, data: unknown, options: unknown) => void>(),
        visit: vi.fn<(url: string) => void>(),
        reload: vi.fn<() => void>(),
        on: () => () => undefined,
    },
    post: vi.fn<(url: string, options: unknown) => void>(),
    put: vi.fn<(url: string, options: unknown) => void>(),
    transformed: { payload: undefined as unknown },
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
                post,
                put,
                transform: (callback: (values: unknown) => unknown) => {
                    transformed.payload = callback(form.data());

                    return form;
                },
            });
        },
        usePage: () => ({ url: '/posts', props: { flash: {} } }),
    };
});

import PostForm from './components/PostForm.vue';
import Index from './Index.vue';

enableAutoUnmount(afterEach);
beforeEach(() => {
    vi.clearAllMocks();
    document.body.innerHTML = '';
});

const category = { uuid: '0192f0c0-0000-7000-8000-00000000000c', name: 'Roofing' };
const record = {
    uuid: '0192f0c0-0000-7000-8000-000000000001',
    title: 'Storm damage guide',
    slug: 'storm-damage-guide',
    content: '<p>Body</p>',
    excerpt: null,
    meta_title: null,
    meta_description: null,
    meta_keywords: null,
    category,
    status: 'published',
    scheduled_at: null,
    published_at: '2026-11-01T12:00:00+00:00',
    cover_image_url: null,
    author_name: 'Aqua Shield',
    seo_score: null,
    eeat_score: null,
    human_writing_index: null,
    ai_detection_risk: null,
    is_ai_generated: false,
    is_deleted: false,
};
const aiOptions = {
    providers: [],
    image_provider: 'openai',
    image_model: 'image',
    image_size: '1536x1024',
    daily_generations: 5,
    daily_topic_requests: 10,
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
        (element) => element.textContent?.trim() === label,
    )!;

const indexProps = {
    posts: { data: [record], meta: { current_page: 2, per_page: 25, total: 60 } },
    filters: { sort_field: 'created_at', sort_order: -1, trashed: false },
    categoryOptions: [category],
    canCreate: true,
    canView: true,
    canUpdate: true,
    canDelete: true,
    canRestore: true,
    canBulkDelete: true,
    canBulkRestore: true,
};

describe('Posts/Index', () => {
    it('renders server rows with the server-clamped pagination', async () => {
        const wrapper = await render(Index, indexProps);
        const table = wrapper.findComponent(DataTableKit);

        expect(wrapper.text()).toContain('Storm damage guide');
        expect(propOf(table, 'page')).toBe(2);
        expect(propOf(table, 'perPage')).toBe(25);
    });

    it('confirms a single delete before sending it', async () => {
        const wrapper = await render(Index, indexProps);

        wrapper
            .findComponent(DataTableRowActions)
            .props('actions')
            .find((action) => action.label === 'Delete')!.onSelect!();
        await flushPromises();
        expect(router.delete).not.toHaveBeenCalled();
        button('Delete post').click();

        expect(router.delete).toHaveBeenCalledWith(`/posts/${record.uuid}`, expect.anything());
    });

    it('sends UUIDs for a bulk delete', async () => {
        const wrapper = await render(Index, indexProps);

        wrapper.findComponent(DataTableKit).vm.$emit('bulkDelete', [record]);

        expect(router.post).toHaveBeenCalledWith(
            '/posts/bulk-delete',
            { uuids: [record.uuid] },
            expect.anything(),
        );
    });
});

describe('PostForm', () => {
    const props = { aiOptions, categoryOptions: [category] };

    it('sends the trimmed payload of a new post', async () => {
        const wrapper = await render(PostForm, props);

        await wrapper.get('input[name="title"]').setValue('  Roof checklist  ');
        // The editor is a lazy chunk.
        await vi.dynamicImportSettled();
        await flushPromises();
        wrapper.findComponent({ name: 'RichTextEditor' }).vm.$emit('update:modelValue', '<p>x</p>');
        await wrapper.get('form').trigger('submit');

        expect(transformed.payload).toMatchObject({ title: 'Roof checklist', content: '<p>x</p>' });
        expect(post).toHaveBeenCalledWith('/posts', {
            preserveScroll: true,
            preserveState: 'errors',
        });
    });

    it('confirms before saving a published post as a draft', async () => {
        const wrapper = await render(PostForm, { ...props, post: record });

        wrapper
            .findAllComponents({ name: 'SelectField' })
            .find((field) => field.props('name') === 'status')!
            .vm.$emit('update:modelValue', 'draft');
        await wrapper.get('form').trigger('submit');
        await flushPromises();

        expect(put).not.toHaveBeenCalled();
        button('Save without publishing').click();
        expect(put).toHaveBeenCalledWith(`/posts/${record.uuid}`, expect.anything());
    });

    it('blocks saving under a suspended category', async () => {
        const wrapper = await render(PostForm, {
            ...props,
            post: { ...record, category: { uuid: 'suspended', name: 'Old' } },
        });

        expect(wrapper.text()).toContain('Old is suspended.');
        expect(button('Save post').disabled).toBe(true);
    });

    it('offers to undo removing the stored cover', async () => {
        const wrapper = await render(PostForm, {
            ...props,
            post: { ...record, cover_image_url: '/cover.webp' },
        });

        button('Remove cover').click();
        await flushPromises();
        expect(wrapper.text()).toContain('Cover will be removed when saved.');
        button('Undo').click();
        await flushPromises();

        expect(wrapper.find('img[src="/cover.webp"]').exists()).toBe(true);
    });
});
