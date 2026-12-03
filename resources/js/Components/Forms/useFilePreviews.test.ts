// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, shallowRef } from 'vue';
import { renderComposable } from '@/test/composable';
import { useFilePreviews } from './useFilePreviews';

/**
 * A URL that is not revoked pins the whole File in memory for the life of the
 * document. The dropzones reorder and remove files constantly.
 */
const createObjectURL = vi.fn<(file: File) => string>();
const revokeObjectURL = vi.fn<(url: string) => void>();

const image = (name: string): File => new File(['x'], name, { type: 'image/png' });

const render = (initial: File[]) => {
    const files = shallowRef(initial);
    const { result, unmount } = renderComposable(() => useFilePreviews(files));

    return { files, previews: result, unmount };
};

beforeEach(() => {
    createObjectURL.mockReset();
    revokeObjectURL.mockReset();
    createObjectURL.mockImplementation((file: File) => `blob:${file.name}`);

    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;
});

describe('useFilePreviews', () => {
    it('reuses the URL across a reorder', async () => {
        const first = image('a.png');
        const second = image('b.png');
        const { files, previews } = render([first, second]);

        files.value = [second, first];
        await nextTick();

        expect(previews.value.map((preview) => preview.url)).toEqual(['blob:b.png', 'blob:a.png']);
        expect(createObjectURL).toHaveBeenCalledTimes(2);
        expect(revokeObjectURL).not.toHaveBeenCalled();
    });

    it('revokes the URL of a removed file only', async () => {
        const first = image('a.png');
        const second = image('b.png');
        const { files } = render([first, second]);

        files.value = [second];
        await nextTick();

        expect(revokeObjectURL).toHaveBeenCalledTimes(1);
        expect(revokeObjectURL).toHaveBeenCalledWith('blob:a.png');
    });

    it('revokes everything on unmount', () => {
        render([image('a.png'), image('b.png')]).unmount();

        expect(revokeObjectURL).toHaveBeenCalledTimes(2);
    });

    it('skips files the filter rejects without allocating a URL', () => {
        const { previews } = render([new File(['x'], 'c.pdf', { type: 'application/pdf' })]);

        expect(previews.value).toEqual([]);
        expect(createObjectURL).not.toHaveBeenCalled();
    });
});
