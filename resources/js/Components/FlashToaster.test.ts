// @vitest-environment jsdom
/**
 * Runs the real toast library: what matters is that the message reaches the
 * screen and leaves it again.
 */
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';
import { toast } from 'vue-sonner';

const { page } = vi.hoisted(() => ({
    page: { props: {} as { flash?: { status: string | null; error: string | null } } },
}));
const reactivePage = reactive(page);

vi.mock('@inertiajs/vue3', () => ({ usePage: () => reactivePage }));

import FlashToaster from './FlashToaster.vue';

enableAutoUnmount(afterEach);

const advance = async (milliseconds: number): Promise<void> => {
    await vi.advanceTimersByTimeAsync(milliseconds);
    await flushPromises();
};

const render = async (status: string | null, error: string | null = null): Promise<void> => {
    reactivePage.props.flash = { status, error };
    mount(FlashToaster, { attachTo: document.body });
    await advance(100);
};

const shown = (): string => document.body.textContent ?? '';

beforeEach(() => vi.useFakeTimers());

afterEach(async () => {
    toast.dismiss();
    await advance(1_000);
    vi.useRealTimers();
});

describe('FlashToaster', () => {
    it('shows a flashed status and removes it after five seconds', async () => {
        await render('profile-information-updated');

        expect(shown()).toContain('Profile updated.');

        await advance(4_000);
        expect(shown()).toContain('Profile updated.');

        await advance(2_000);
        expect(shown()).not.toContain('Profile updated.');
    });

    it('keeps a flashed error until it is closed', async () => {
        await render(null, 'That record no longer exists.');

        await advance(60_000);

        expect(shown()).toContain('That record no longer exists.');
    });

    it('shows the flash of a later response', async () => {
        await render(null);

        reactivePage.props.flash = { status: 'Post deleted.', error: null };
        await advance(100);

        expect(shown()).toContain('Post deleted.');
    });
});
