// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import type { FileSizeLimits } from '@/lib/files';
import FileDropzone from './FileDropzone.vue';

const image = (name = 'photo.jpg', bytes = 3): File =>
    new File(['x'.repeat(bytes)], name, { type: 'image/jpeg' });

const pdf = (name = 'invoice.pdf'): File =>
    new File(['%PDF-1.4'], name, { type: 'application/pdf' });

const render = (
    files: File[] = [],
    limits: { maxSizeMb?: number; maxFiles?: number; maxSizeMbByType?: FileSizeLimits } = {
        maxSizeMb: 0.002,
        maxFiles: 2,
    },
) => {
    const wrapper = mount(FileDropzone, {
        props: {
            label: 'Attachments',
            name: 'attachments',
            files,
            accept: 'image/jpeg,image/png,application/pdf',
            multiple: true,
            ...limits,
        },
    });

    const select = async (selection: File[]): Promise<void> => {
        const input = wrapper.find<HTMLInputElement>('input[type="file"]');
        Object.defineProperty(input.element, 'files', { configurable: true, value: selection });
        await input.trigger('change');
    };

    const accepted = () => wrapper.emitted<[File[]]>('update:files');

    return { wrapper, select, accepted };
};

describe('FileDropzone validation', () => {
    it('accepts an image and a PDF within the type and size limits', async () => {
        const { select, accepted } = render();

        await select([image(), pdf()]);

        expect(accepted()?.[0]?.[0]).toHaveLength(2);
    });

    it.each([
        [new File([new Uint8Array(4096)], 'big.jpg', { type: 'image/jpeg' }), /larger than/i],
        [new File(['notes'], 'notes.txt', { type: 'text/plain' }), /not an accepted file type/i],
    ])('rejects %o and keeps the selection', async (file, message) => {
        const { wrapper, select, accepted } = render();

        await select([file]);

        expect(accepted()).toBeUndefined();
        expect(wrapper.emitted<[string]>('reject')?.[0]?.[0]).toMatch(message);
        expect(wrapper.find('[role="alert"]').text()).toMatch(message);
    });

    it('appends new files to an existing multiple selection', async () => {
        const first = image('first.jpg');
        const second = image('second.jpg');
        const { select, accepted } = render([first]);

        await select([second]);

        expect(accepted()?.[0]?.[0]).toEqual([first, second]);
    });

    it('caps the whole selection at maxFiles', async () => {
        const { wrapper, select, accepted } = render([image('a.jpg'), image('b.jpg')]);

        await select([image('c.jpg')]);

        expect(accepted()).toBeUndefined();
        expect(wrapper.emitted<[string]>('reject')?.[0]?.[0]).toMatch(/at most 2 files/i);
    });

    it('applies a separate size limit per file category', async () => {
        const { select, accepted } = render([], {
            maxSizeMbByType: { image: 0.001, pdf: 0.003 },
        });

        await select([new File([new Uint8Array(2048)], 'big.jpg', { type: 'image/jpeg' })]);
        expect(accepted()).toBeUndefined();

        await select([new File([new Uint8Array(2048)], 'doc.pdf', { type: 'application/pdf' })]);
        expect(accepted()).toHaveLength(1);
    });
});
