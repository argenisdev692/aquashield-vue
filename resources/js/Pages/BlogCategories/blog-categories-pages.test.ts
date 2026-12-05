// @vitest-environment jsdom
import { propOf } from '@/test/props';
import '@/test/observers';
import type * as Inertia from '@inertiajs/vue3';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';
import DataTableKit from '@/Components/DataTable/DataTableKit.vue';
import DataTableRowActions from '@/Components/DataTable/DataTableRowActions.vue';

const { router, post, put } = vi.hoisted(() => ({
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
}));

vi.mock('@inertiajs/vue3', async (importOriginal) => {
    const actual = await importOriginal<typeof Inertia>();

    return {
        ...actual,
        Head: { render: () => null },
        Link: (await import('@/test/inertia')).LinkStub,
        router,
        useForm: (data: Record<string, never>) =>
            Object.assign(actual.useForm(data), { post, put }),
        usePage: () => ({ url: '/blog-categories?page=2', props: { flash: {} } }),
    };
});

import BlogCategoryForm from './components/BlogCategoryForm.vue';
import Index from './Index.vue';
import Show from './Show.vue';

enableAutoUnmount(afterEach);
beforeEach(() => {
    vi.clearAllMocks();
    document.body.innerHTML = '';
});

const UUID = '0192f0c0-0000-7000-8000-000000000001';

const category: Modules.Blog.Data.BlogCategoryData = {
    uuid: UUID,
    blog_category_name: 'Water Mitigation',
    blog_category_slug: 'water-mitigation',
    blog_category_description: 'Drying and restoration',
    blog_category_image: null,
    image_url: null,
    status: 'active',
    posts_count: 3,
    created_by: 'Aqua Shield',
    created_at: '2026-11-29T10:00:00+00:00',
    updated_at: null,
    deleted_at: null,
};
const deletedCategory = { ...category, deleted_at: '2026-11-29T11:00:00+00:00' };

const indexProps = {
    categories: {
        data: [category],
        current_page: 2,
        last_page: 3,
        per_page: 25,
        from: 26,
        to: 50,
        total: 60,
    },
    filters: {
        search: null,
        status: null,
        trashed: false,
        sort: '-created_at',
        page: 2,
        perPage: 25,
    },
    canCreate: true,
    canView: true,
    canUpdate: true,
    canDelete: true,
    canRestore: true,
    canBulkDelete: true,
    canBulkRestore: true,
    canExport: true,
};

const showProps = {
    category: { data: category },
    canUpdate: true,
    canDelete: true,
    canRestore: false,
};

const render = async (component: Component, props: Record<string, unknown> = {}) => {
    const wrapper = mount(component, { attachTo: document.body, props });
    await flushPromises();

    return wrapper;
};

const button = (label: string): HTMLButtonElement => {
    const match = [...document.body.querySelectorAll('button')].find(
        (element) => element.textContent?.trim() === label,
    );

    if (match === undefined) {
        throw new Error(`No button labelled ${label}`);
    }

    return match;
};

const click = async (label: string): Promise<void> => {
    button(label).click();
    await flushPromises();
};

type FailureOptions = { onHttpException: (response: { status: number }) => boolean };

describe('BlogCategories/Index', () => {
    const actionsOf = (wrapper: Awaited<ReturnType<typeof render>>) =>
        wrapper.findComponent(DataTableRowActions).props('actions');

    it('renders server rows with the server-clamped pagination', async () => {
        const wrapper = await render(Index, indexProps);
        const table = wrapper.findComponent(DataTableKit);

        expect(wrapper.text()).toContain('Water Mitigation');
        expect(propOf(table, 'page')).toBe(2);
        expect(propOf(table, 'perPage')).toBe(25);
        expect(wrapper.find('a[href="/blog-categories/create"]').exists()).toBe(true);
    });

    it('confirms a single delete before sending the request', async () => {
        const wrapper = await render(Index, indexProps);

        actionsOf(wrapper).find((action) => action.label === 'Delete')!.onSelect!();
        await flushPromises();
        expect(router.delete).not.toHaveBeenCalled();
        await click('Delete category');

        expect(router.delete).toHaveBeenCalledWith(
            `/blog-categories/${UUID}`,
            expect.objectContaining({ preserveScroll: true }),
        );
    });

    it('offers restore for a soft-deleted row', async () => {
        const wrapper = await render(Index, {
            ...indexProps,
            categories: { ...indexProps.categories, data: [deletedCategory] },
        });

        actionsOf(wrapper).find((action) => action.label === 'Restore')!.onSelect!();

        expect(router.patch).toHaveBeenCalledWith(
            `/blog-categories/${UUID}/restore`,
            {},
            expect.objectContaining({ preserveScroll: true }),
        );
    });

    it.each([
        ['bulkDelete', '/blog-categories/bulk-delete'],
        ['bulkRestore', '/blog-categories/bulk-restore'],
    ])('sends UUIDs for %s and shows a rejection', async (event, url) => {
        const wrapper = await render(Index, indexProps);

        wrapper.findComponent(DataTableKit).vm.$emit(event, [category]);

        expect(router.post).toHaveBeenCalledWith(
            url,
            { uuids: [UUID] },
            expect.objectContaining({ preserveScroll: true }),
        );

        (router.post.mock.calls[0]![2] as FailureOptions).onHttpException({ status: 403 });
        await flushPromises();

        expect(wrapper.text()).toContain('permission');
    });

    it('hides the create action without the server capability', async () => {
        const wrapper = await render(Index, { ...indexProps, canCreate: false });

        expect(wrapper.find('a[href="/blog-categories/create"]').exists()).toBe(false);
    });

    it('surfaces a malformed table URL error', async () => {
        const wrapper = await render(Index, {
            ...indexProps,
            errors: { filter: 'Unknown filter [foo].' },
        });

        expect(wrapper.text()).toContain('Unknown filter [foo].');
    });
});

describe('BlogCategories/Show', () => {
    it('renders the category and its edit link', async () => {
        const wrapper = await render(Show, showProps);

        expect(wrapper.text()).toContain('water-mitigation');
        expect(wrapper.find(`a[href="/blog-categories/${UUID}/edit"]`).exists()).toBe(true);
    });

    it('keeps the confirmation open and explains a rejected delete', async () => {
        await render(Show, showProps);

        await click('Delete');
        expect(router.delete).not.toHaveBeenCalled();
        await click('Delete category');
        (router.delete.mock.calls[0]![1] as FailureOptions).onHttpException({ status: 403 });
        await flushPromises();

        const dialog = document.body.querySelector('[role="dialog"]');
        expect(dialog?.querySelector('[role="alert"]')?.textContent).toContain('permission');
    });

    it('restores a deleted category once and hides edit and delete', async () => {
        const wrapper = await render(Show, {
            category: { data: deletedCategory },
            canUpdate: false,
            canDelete: false,
            canRestore: true,
        });

        expect(wrapper.text()).not.toContain('Edit');
        await click('Restore');
        await click('Restore');

        expect(button('Restore').disabled).toBe(true);
        expect(router.patch).toHaveBeenCalledTimes(1);
    });
});

describe('BlogCategoryForm', () => {
    const options = { preserveScroll: true, preserveState: 'errors' };

    it('posts a new category', async () => {
        const wrapper = await render(BlogCategoryForm);

        await wrapper.get('input[name="blog_category_name"]').setValue('Roofing');
        await wrapper.get('form').trigger('submit');

        expect(post).toHaveBeenCalledWith('/blog-categories', options);
    });

    it('maps the category into the edit form and puts to its UUID route', async () => {
        const wrapper = await render(BlogCategoryForm, { category });

        expect(
            wrapper.get<HTMLInputElement>('input[name="blog_category_slug"]').element.value,
        ).toBe('water-mitigation');
        await wrapper.get('form').trigger('submit');

        expect(put).toHaveBeenCalledWith(`/blog-categories/${UUID}`, options);
    });

    it('returns to the category after cancelling an edit', async () => {
        await render(BlogCategoryForm, { category });

        await click('Cancel');

        expect(router.visit).toHaveBeenCalledWith(`/blog-categories/${UUID}`);
    });
});
