// @vitest-environment jsdom
import '@/test/observers';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import ImagesDropzone from '@/Components/Forms/ImagesDropzone.vue';
import { a11yViolations } from '@/test/a11y';
import ImageLightbox from './ImageLightbox.vue';

const images = [1, 2, 3].map((n) => ({ url: `/photo-${n}.webp`, alt: `Photo ${n}` }));

beforeAll(() => {
    URL.createObjectURL ??= () => 'blob:preview';
    URL.revokeObjectURL ??= () => undefined;
});

enableAutoUnmount(afterEach);
beforeEach(() => {
    document.body.innerHTML = '';
});

const show = async (index: number | null = 0) => {
    const wrapper = mount(ImageLightbox, {
        attachTo: document.body,
        props: {
            images,
            title: 'Kitchen',
            index,
            'onUpdate:index': (next: number | null) => void wrapper.setProps({ index: next }),
        },
    });
    await flushPromises();

    return wrapper;
};

const dialog = (): HTMLElement | null => document.body.querySelector('[role="dialog"]');

const press = async (key: string): Promise<void> => {
    dialog()?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    await flushPromises();
};

const click = async (name: string): Promise<void> => {
    document.body.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)?.click();
    await flushPromises();
};

const shown = (): string | null | undefined =>
    dialog()?.querySelector('[data-lightbox-stage] img')?.getAttribute('src');

describe('ImageLightbox', () => {
    it('shows nothing until a picture is chosen', async () => {
        await show(null);

        expect(dialog()).toBeNull();
    });

    it('walks the pictures with the arrows and the buttons, and stops at the ends', async () => {
        await show();

        await press('ArrowLeft');
        expect(shown()).toBe('/photo-1.webp');

        await press('ArrowRight');
        expect(shown()).toBe('/photo-2.webp');

        await click('Next image');
        await click('Next image');
        expect(shown()).toBe('/photo-3.webp');
        expect(dialog()?.textContent).toContain('Image 3 of 3');
    });

    it('zooms from the buttons and keys, and starts the next picture fitted', async () => {
        await show();

        await click('Zoom in');
        expect(dialog()?.textContent).toContain('150%');

        await press('-');
        expect(dialog()?.textContent).toContain('100%');

        await press('+');
        await click('Next image');
        expect(dialog()?.textContent).toContain('100%');
    });

    it('says so when a picture cannot be loaded', async () => {
        await show();

        dialog()?.querySelector('[data-lightbox-stage] img')?.dispatchEvent(new Event('error'));
        await flushPromises();

        expect(dialog()?.textContent).toContain('This image could not be loaded.');
    });

    it('closes on Escape', async () => {
        const wrapper = await show();

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await flushPromises();

        expect(wrapper.props('index')).toBeNull();
    });

    it('gives the focus back to what opened it', async () => {
        const opener = document.body.appendChild(document.createElement('button'));
        opener.focus();
        const wrapper = await show(null);

        await wrapper.setProps({ index: 0 });
        await flushPromises();
        expect(document.activeElement).not.toBe(opener);

        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        // Reka hands the focus back a tick after the content is gone.
        await vi.waitFor(() => expect(document.activeElement).toBe(opener));
    });

    it('has no accessibility violations', async () => {
        await show();

        expect(await a11yViolations(document.body)).toEqual([]);
    });
});

describe('ImagesDropzone previews', () => {
    it('opens a chosen file in the viewer before it is uploaded', async () => {
        const wrapper = mount(ImagesDropzone, {
            attachTo: document.body,
            props: {
                label: 'Images',
                name: 'images',
                files: [new File(['x'], 'roof.png', { type: 'image/png' })],
            },
        });
        await flushPromises();

        await click('View roof.png');

        expect(dialog()?.textContent).toContain('Image 1 of 1');
        expect(wrapper.emitted('update:files')).toBeUndefined();
    });
});
