// @vitest-environment jsdom
import '@/test/observers';
import type * as Inertia from '@inertiajs/vue3';
import { PiniaColada } from '@pinia/colada';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';
import { productForm, productSchema } from '@/Modules/Products/schemas/product';
import { a11yViolations } from '@/test/a11y';

const { post } = vi.hoisted(() => ({ post: vi.fn<(url: string, options: unknown) => void>() }));

vi.mock('@inertiajs/vue3', async (importOriginal) => {
    const actual = await importOriginal<typeof Inertia>();

    return {
        ...actual,
        Head: { render: () => null },
        Link: (await import('@/test/inertia')).LinkStub,
        router: { on: () => () => undefined, visit: vi.fn<(url: string) => void>() },
        useForm: (data: Record<string, string>) => Object.assign(actual.useForm(data), { post }),
        usePage: () => ({ url: '/products', props: { flash: {} } }),
    };
});

import ProductForm from '@/Modules/Products/components/ProductForm.vue';
import Index from './Index.vue';
import Show from './Show.vue';

enableAutoUnmount(afterEach);
beforeEach(() => {
    vi.clearAllMocks();
    document.body.innerHTML = '';
});

const category = { value: '0192f0c0-0000-7000-8000-0000000000aa', label: 'Drying' };

const product: Modules.Products.Data.ProductData = {
    uuid: '0192f0c0-0000-7000-8000-000000000002',
    product_name: 'Air mover',
    product_description: null,
    price: '190.00',
    unit: null,
    order_position: null,
    category_uuid: category.value,
    category_name: category.label,
    created_at: '2026-12-04T10:00:00+00:00',
    updated_at: null,
    deleted_at: null,
};

const render = async (component: Component, props: Record<string, unknown>) => {
    const wrapper = mount(component, {
        attachTo: document.body,
        props,
        global: {
            plugins: [createPinia(), PiniaColada],
            stubs: { AppLayout: true },
        },
    });
    await flushPromises();

    return wrapper;
};

describe('Products pages', () => {
    it('formats the price and has no accessibility violations in the list', async () => {
        const wrapper = await render(Index, {
            products: { data: [product], current_page: 1, per_page: 15, total: 1 },
            filters: {
                category: null,
                search: null,
                trashed: false,
                sort: '-created_at',
                page: 1,
                perPage: 15,
            },
            categories: [category],
            canCreate: true,
            canView: true,
            canUpdate: true,
            canDelete: true,
            canRestore: true,
            canBulkDelete: true,
            canBulkRestore: true,
        });

        expect(wrapper.text()).toContain('$190.00');
        expect(wrapper.find(`a[href="/products/${product.uuid}"]`).exists()).toBe(true);
        expect(await a11yViolations(wrapper.element.parentElement!)).toEqual([]);
    });

    it('speaks an unset value on the detail screen', async () => {
        const wrapper = await render(Show, {
            product: { data: product },
            canUpdate: true,
            canDelete: true,
            canRestore: false,
        });

        expect(wrapper.text()).toContain('Not set');
        expect(await a11yViolations(wrapper.element.parentElement!)).toEqual([]);
    });

    it('requires a name and a category before posting', async () => {
        const wrapper = await render(ProductForm, { categories: [category] });

        await wrapper.get('form').trigger('submit');
        await flushPromises();

        expect(post).not.toHaveBeenCalled();
        expect(wrapper.text()).toContain('Choose a category');
        expect(wrapper.text()).toContain('Enter the product name');
    });
});

describe('productSchema', () => {
    const base = { ...productForm([category], product) };

    it.each(['0', '190', '190.5', '.99', '99999999.99', ''])('accepts the price %s', (price) => {
        expect(productSchema.safeParse({ ...base, price }).success).toBe(true);
    });

    it.each(['1,000', '-1', '1.999', '100000000', 'free'])('rejects the price %s', (price) => {
        expect(productSchema.safeParse({ ...base, price }).success).toBe(false);
    });

    it('starts empty when the stored category is no longer offered', () => {
        expect(productForm([], product).category_uuid).toBe('');
    });
});
