// @vitest-environment jsdom
import { renderComposable } from '@/test/composable';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { reload } = vi.hoisted(() => ({ reload: vi.fn<(options: { only: string[] }) => void>() }));

vi.mock('@inertiajs/vue3', () => ({ router: { reload } }));

import { useProfilePhotoUpload } from './useProfilePhotoUpload';

const fetchMock = vi.fn<(path: string, init: RequestInit) => Promise<unknown>>();
const answer = (status: number, payload: unknown) => ({
    status,
    ok: status < 400,
    redirected: false,
    json: async () => payload,
    text: async () => JSON.stringify(payload),
});
const file = new File(['x'], 'me.png', { type: 'image/png' });

beforeEach(() => {
    reload.mockReset();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const run = () => renderComposable(() => useProfilePhotoUpload()).result;

describe('useProfilePhotoUpload', () => {
    it('sends the file as multipart and reloads the user', async () => {
        fetchMock.mockResolvedValue(answer(200, {}));
        const photo = run();

        await photo.upload(file);

        const init = fetchMock.mock.calls[0]![1];
        expect(init.body).toBeInstanceOf(FormData);
        // The browser writes the multipart boundary itself.
        expect(init.headers).not.toHaveProperty('Content-Type');
        expect(reload).toHaveBeenCalledWith({ only: ['user'] });
    });

    it.each([
        [422, { message: 'x', errors: { photo: ['Too large.'] } }, 'Too large.'],
        [500, { message: 'SQLSTATE' }, 'The profile photo could not be saved. Try again.'],
    ])('explains a %s without leaking the server', async (status, payload, message) => {
        fetchMock.mockResolvedValue(answer(status, payload));
        const photo = run();

        await photo.upload(file);

        expect(photo.error.value).toBe(message);
        expect(reload).not.toHaveBeenCalled();
    });

    it('never shows the text of a dropped connection', async () => {
        fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
        const photo = run();

        await photo.remove();

        expect(photo.error.value).toBe('The profile photo could not be removed. Try again.');
        expect(photo.uploading.value).toBe(false);
    });
});
