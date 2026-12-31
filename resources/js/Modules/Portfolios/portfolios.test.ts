// @vitest-environment jsdom
import '@/test/observers';
import type * as Inertia from '@inertiajs/vue3';
import { PiniaColada } from '@pinia/colada';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';
import { a11yViolations } from '@/test/a11y';
import { renderComposable } from '@/test/composable';

type Visit = (url: string, data?: unknown, options?: Record<string, unknown>) => void;

const { post, put, remove, upload, transforms, sortable } = vi.hoisted(() => ({
    /**
     * The options each list handed to SortableJS, in mount order (the gallery, then its
     * dropzone). jsdom cannot drag, so tests call them.
     */
    sortable: { lists: [] as Record<string, unknown>[] },
    post: vi.fn<(url: string, options: unknown) => void>(),
    put: vi.fn<Visit>(),
    upload: vi.fn<Visit>(),
    remove: vi.fn<(url: string, options?: Record<string, unknown>) => void>(),
    transforms: [] as ((data: Record<string, unknown>) => unknown)[],
}));

vi.mock('@vueuse/integrations/useSortable', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@vueuse/integrations/useSortable')>()),
    useSortable: (_el: unknown, _list: unknown, options: Record<string, unknown>) => {
        sortable.lists.push(options);

        return {
            start: vi.fn<() => void>(),
            stop: vi.fn<() => void>(),
            option: vi.fn<() => void>(),
        };
    },
}));

vi.mock('@inertiajs/vue3', async (importOriginal) => {
    const actual = await importOriginal<typeof Inertia>();

    return {
        ...actual,
        Head: { render: () => null },
        Link: (await import('@/test/inertia')).LinkStub,
        router: {
            on: () => () => undefined,
            visit: vi.fn<(url: string) => void>(),
            put,
            post: upload,
            delete: remove,
        },
        useForm: (data: Record<string, string>) => {
            const form = actual.useForm(data);

            return Object.assign(form, {
                post,
                transform: (callback: (data: Record<string, unknown>) => unknown) => {
                    transforms.push(callback);

                    return form;
                },
            });
        },
        usePage: () => ({ url: '/portfolios', props: { flash: {} } }),
    };
});

import PortfolioForm from './components/PortfolioForm.vue';
import PortfolioGalleryManager from './components/PortfolioGalleryManager.vue';
import { usePortfolioGallery } from './composables/usePortfolioGallery';
import {
    NO_PROJECT_TYPE,
    PORTFOLIO_MAX_IMAGES,
    portfolioForm,
    portfolioSchema,
    projectTypeValue,
} from './schemas/portfolio';
import { projectTypeForm } from './schemas/projectType';
import Index from '@/Pages/Portfolios/Index.vue';
import Show from '@/Pages/Portfolios/Show.vue';

enableAutoUnmount(afterEach);
beforeEach(() => {
    vi.clearAllMocks();
    transforms.length = 0;
    sortable.lists.length = 0;
    document.body.innerHTML = '';
});

/** Calls an Inertia visit callback the way the router does. */
const invoke = (
    options: Record<string, unknown> | undefined,
    name: string,
    ...args: unknown[]
): void => {
    const handler = options?.[name];

    if (typeof handler === 'function') {
        handler(...args);
    }
};

const UUID = '0192f0c0-0000-7000-8000-000000000010';
const imageUuid = (n: number): string =>
    `0192f0c0-0000-7000-8000-0000000001${String(n).padStart(2, '0')}`;

const images: Modules.Portfolios.Data.PortfolioImageData[] = [1, 2, 3].map((n) => ({
    uuid: imageUuid(n),
    url: `https://cdn.example.test/portfolios/${n}.webp`,
    position: n - 1,
}));

const type = { value: '0192f0c0-0000-7000-8000-0000000000bb', label: 'Drying — Flood' };
const statuses = [
    { value: 'active', label: 'Active' },
    { value: 'inactive', label: 'Inactive' },
];

const portfolio: Modules.Portfolios.Data.PortfolioData = {
    uuid: UUID,
    title: 'Basement flood',
    description: null,
    status: 'active',
    project_type_uuid: type.value,
    project_type_title: 'Flood',
    cover_url: images[0]?.url ?? null,
    images_count: 3,
    created_by: 'Ada Lovelace',
    created_at: '2026-12-04T10:00:00+00:00',
    updated_at: null,
    deleted_at: null,
};

const render = async (component: Component, props: Record<string, unknown>) => {
    const wrapper = mount(component, {
        attachTo: document.body,
        props,
        global: { plugins: [createPinia(), PiniaColada], stubs: { AppLayout: true } },
    });
    await flushPromises();

    return wrapper;
};

describe('portfolio schemas', () => {
    const base = portfolioForm([type], portfolio);
    const file = (name: string, mime: string, bytes = 10): File =>
        new File([new Uint8Array(bytes)], name, { type: mime });

    it('requires a title', () => {
        expect(portfolioSchema.safeParse({ ...base, title: '  ' }).success).toBe(false);
    });

    it('accepts JPEG, PNG and WebP up to the size limit', () => {
        const images = [
            file('a.jpg', 'image/jpeg'),
            file('b.png', 'image/png'),
            file('c.webp', 'image/webp'),
        ];

        expect(portfolioSchema.safeParse({ ...base, images }).success).toBe(true);
    });

    it('rejects a GIF, an oversized image and a gallery past the cap', () => {
        const gif = [file('a.gif', 'image/gif')];
        const large = [file('b.png', 'image/png', 5 * 1024 * 1024 + 1)];
        const crowd = Array.from({ length: PORTFOLIO_MAX_IMAGES + 1 }, (_, n) =>
            file(`${n}.png`, 'image/png'),
        );

        expect(portfolioSchema.safeParse({ ...base, images: gif }).success).toBe(false);
        expect(portfolioSchema.safeParse({ ...base, images: large }).success).toBe(false);
        expect(portfolioSchema.safeParse({ ...base, images: crowd }).success).toBe(false);
    });

    it('starts with no project type when the stored one is no longer offered', () => {
        expect(portfolioForm([], portfolio).project_type_uuid).toBe(NO_PROJECT_TYPE);
        expect(projectTypeValue(NO_PROJECT_TYPE)).toBeNull();
        expect(projectTypeValue(type.value)).toBe(type.value);
    });

    it('starts a project type without a category that is no longer offered', () => {
        expect(projectTypeForm([], undefined).service_category_uuid).toBe('');
    });
});

describe('usePortfolioGallery', () => {
    const setup = () => renderComposable(() => usePortfolioGallery(UUID, images)).result;
    const reversed = [imageUuid(3), imageUuid(2), imageUuid(1)];

    /** Holds a visit open, like a slow request, until the test finishes it. */
    const hold = () => {
        const open: Record<string, unknown>[] = [];

        put.mockImplementation((_url, _data, options) => {
            open.push(options ?? {});
        });

        return {
            open,
            finish: (index = 0, succeed = true) => {
                invoke(open[index], succeed ? 'onSuccess' : 'onHttpException', { status: 403 });
                invoke(open[index], 'onFinish');
            },
        };
    };

    it('shows a new order at once and writes it in one request', () => {
        const visit = hold();
        const gallery = setup();

        gallery.arrange([...gallery.items.value].reverse());

        expect(gallery.items.value.map((item) => item.id)).toEqual(reversed);
        expect(put).toHaveBeenCalledOnce();
        expect(put.mock.calls[0]?.[0]).toBe(`/portfolios/${UUID}/images/order`);
        expect(put.mock.calls[0]?.[1]).toEqual({ order: reversed });

        visit.finish();

        // Saved: the page props now carry the order, so the local copy is dropped.
        expect(gallery.items.value.map((item) => item.id)).toEqual(images.map((i) => i.uuid));
    });

    it('sends one request at a time and only the latest arrangement after it', () => {
        const visit = hold();
        const gallery = setup();

        gallery.arrange([...gallery.items.value].reverse());
        const second = [...gallery.items.value];
        second.push(second.shift() ?? { id: '', url: '' });
        gallery.arrange(second);
        gallery.arrange([...second].reverse());

        expect(put).toHaveBeenCalledOnce();

        visit.finish(0);

        expect(put).toHaveBeenCalledTimes(2);
        expect(put.mock.calls[1]?.[1]).toEqual({
            order: [...second].reverse().map((item) => item.id),
        });
    });

    it('puts the order back and says why when the write is refused', () => {
        const visit = hold();
        const gallery = setup();

        gallery.arrange([...gallery.items.value].reverse());
        visit.finish(0, false);

        expect(gallery.items.value.map((item) => item.id)).toEqual(images.map((i) => i.uuid));
        expect(gallery.failure.value).toBeTruthy();
    });

    it('refuses a bad file before any request and uploads good ones as multipart', () => {
        const gallery = setup();
        const large = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.png', {
            type: 'image/png',
        });
        const good = new File(['x'], 'ok.webp', { type: 'image/webp' });

        expect(gallery.upload([large])).toContain('5 MB');
        expect(gallery.upload([new File(['x'], 'a.gif', { type: 'image/gif' })])).toBeTruthy();
        expect(upload).not.toHaveBeenCalled();

        expect(gallery.upload([good])).toBeNull();
        expect(upload).toHaveBeenCalledOnce();
        expect(upload.mock.calls[0]?.[2]).toMatchObject({ forceFormData: true });
        expect(upload.mock.calls[0]?.[0]).toBe(`/portfolios/${UUID}/images`);
    });

    it('does not upload past the room left in the gallery', () => {
        const gallery = setup();
        const files = Array.from(
            { length: 18 },
            (_, n) => new File(['x'], `${n}.png`, { type: 'image/png' }),
        );

        expect(gallery.upload(files)).toContain('at most 17');
        expect(upload).not.toHaveBeenCalled();
    });

    it('removes one image through its own route, and not while another write runs', () => {
        hold();
        const gallery = setup();

        gallery.arrange([...gallery.items.value].reverse());
        gallery.remove(imageUuid(1), () => undefined);

        expect(remove).not.toHaveBeenCalled();
    });

    it('removes one image through its own route', () => {
        const gallery = setup();

        gallery.remove(imageUuid(2), () => undefined);

        expect(remove.mock.calls[0]?.[0]).toBe(`/portfolios/${UUID}/images/${imageUuid(2)}`);
    });
});

describe('PortfolioGalleryManager', () => {
    it('saves a keyboard reorder as it is made, without a save step', async () => {
        put.mockImplementation((_url, _data, options) => {
            invoke(options, 'onFinish');
        });
        const wrapper = await render(PortfolioGalleryManager, { portfolioUuid: UUID, images });

        expect(wrapper.text()).toContain('3 of 20 images');

        await wrapper
            .get('button[aria-label="Reorder image 1"]')
            .trigger('keydown', { key: 'End' });
        await flushPromises();

        expect(put.mock.calls[0]?.[1]).toEqual({
            order: [imageUuid(2), imageUuid(3), imageUuid(1)],
        });
        expect(wrapper.text()).not.toContain('Save order');
        expect(await a11yViolations(wrapper.element.parentElement ?? document.body)).toEqual([]);
    });

    it('saves a drag of the first image to the last place', async () => {
        put.mockImplementation((_url, _data, options) => {
            invoke(options, 'onFinish');
        });
        const wrapper = await render(PortfolioGalleryManager, { portfolioUuid: UUID, images });
        const tiles = wrapper.findAll('li[data-sortable-item]');
        const gallery = sortable.lists[0];
        const onUpdate = gallery?.onUpdate;

        expect(tiles).toHaveLength(3);
        expect(gallery).toMatchObject({
            draggable: '[data-sortable-item]',
            filter: '[data-sortable-controls]',
        });
        expect(typeof onUpdate).toBe('function');

        // SortableJS has already moved the node when it reports the drag.
        const item = tiles[0]?.element as HTMLElement;
        const from = item.parentElement as HTMLElement;
        from.append(item);
        (onUpdate as (event: unknown) => void)({ item, from, oldIndex: 0, newIndex: 2 });
        await flushPromises();

        // Vue stays the owner of the DOM: the node went back where it was.
        expect(from.firstElementChild).toBe(item);
        expect(put.mock.calls[0]?.[1]).toEqual({
            order: [imageUuid(2), imageUuid(3), imageUuid(1)],
        });
    });

    it('shows the whole image, never a crop', async () => {
        const wrapper = await render(PortfolioGalleryManager, { portfolioUuid: UUID, images });

        expect(wrapper.get('img').classes()).toContain('object-contain');
        expect(wrapper.get('img').classes()).not.toContain('object-cover');
    });

    it('opens an image large without saving anything, and never drags from that button', async () => {
        const wrapper = await render(PortfolioGalleryManager, { portfolioUuid: UUID, images });
        const view = wrapper.get('button[aria-label="View image 2"]');

        expect(view.attributes('data-sortable-controls')).toBeDefined();
        await view.trigger('click');
        await flushPromises();

        expect(document.body.textContent).toContain('Image 2 of 3');
        expect(put).not.toHaveBeenCalled();
    });

    it('uploads the images the moment they are chosen', async () => {
        const wrapper = await render(PortfolioGalleryManager, { portfolioUuid: UUID, images });
        const input = wrapper.get('input[type="file"]').element;
        const file = new File(['x'], 'new.png', { type: 'image/png' });

        Object.defineProperty(input, 'files', { value: [file], configurable: true });
        input.dispatchEvent(new Event('change'));
        await flushPromises();

        expect(upload).toHaveBeenCalledOnce();
    });

    it('asks before removing an image', async () => {
        const wrapper = await render(PortfolioGalleryManager, { portfolioUuid: UUID, images });

        await wrapper.get('button[aria-label="Remove image 2"]').trigger('click');
        await flushPromises();

        expect(remove).not.toHaveBeenCalled();
        expect(document.body.textContent).toContain('Remove image?');
    });
});

describe('PortfolioForm', () => {
    it('requires a title before posting', async () => {
        const wrapper = await render(PortfolioForm, { projectTypes: [type], statuses });

        await wrapper.get('form').trigger('submit');
        await flushPromises();

        expect(post).not.toHaveBeenCalled();
        expect(wrapper.text()).toContain('Enter the title');
    });

    it('posts the gallery on create and sends null for no project type', async () => {
        const wrapper = await render(PortfolioForm, { projectTypes: [type], statuses });

        await wrapper.get('input[name="title"]').setValue('Roof repair');
        await wrapper.get('form').trigger('submit');
        await flushPromises();

        expect(post).toHaveBeenCalledWith('/portfolios', expect.anything());
        const payload = transforms[0]?.({
            title: 'Roof repair',
            description: '',
            status: 'active',
            project_type_uuid: NO_PROJECT_TYPE,
            images: [],
        });

        expect(payload).toMatchObject({ project_type_uuid: null, images: [] });
    });

    it('has no gallery picker when editing: the gallery has its own routes', async () => {
        const wrapper = await render(PortfolioForm, {
            projectTypes: [type],
            statuses,
            portfolio,
        });

        expect(wrapper.find('input[type="file"]').exists()).toBe(false);
    });
});

describe('Portfolios pages', () => {
    it('lists a cover, the status and has no accessibility violations', async () => {
        const wrapper = await render(Index, {
            portfolios: { data: [portfolio], current_page: 1, per_page: 15, total: 1 },
            filters: {
                status: null,
                projectType: null,
                createdFrom: null,
                createdTo: null,
                search: null,
                trashed: false,
                sort: '-created_at',
                page: 1,
                perPage: 15,
            },
            projectTypes: [type],
            statuses,
            canCreate: true,
            canView: true,
            canUpdate: true,
            canDelete: true,
            canRestore: true,
            canBulkDelete: true,
            canBulkRestore: true,
        });

        expect(wrapper.find(`a[href="/portfolios/${UUID}"]`).exists()).toBe(true);
        expect(wrapper.find(`img[src="${portfolio.cover_url}"]`).exists()).toBe(true);
        expect(wrapper.text()).toContain('active');
        expect(await a11yViolations(wrapper.element.parentElement ?? document.body)).toEqual([]);
    });

    it('shows the gallery in order and opens a larger view', async () => {
        const wrapper = await render(Show, {
            portfolio: { data: portfolio, images },
            canUpdate: true,
            canDelete: true,
            canRestore: false,
        });

        const openers = wrapper.findAll('button[aria-label^="Open image"]');

        expect(openers).toHaveLength(3);
        expect(wrapper.text()).toContain('Not set');

        await openers[1]?.trigger('click');
        await flushPromises();

        expect(document.body.textContent).toContain('Image 2 of 3');
    });
});
