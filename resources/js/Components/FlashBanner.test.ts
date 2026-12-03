// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick, reactive } from 'vue';

const { page } = vi.hoisted(() => ({
    page: { props: {} as { flash?: { status: string | null; error: string | null } } },
}));
const reactivePage = reactive(page);

vi.mock('@inertiajs/vue3', () => ({ usePage: () => reactivePage }));

import FlashBanner from './FlashBanner.vue';

describe('FlashBanner', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    it('closes a success message after seven seconds', async () => {
        vi.useFakeTimers();
        reactivePage.props.flash = { status: 'profile-information-updated', error: null };
        const wrapper = mount(FlashBanner);

        await vi.advanceTimersByTimeAsync(6_999);
        expect(wrapper.text()).toBe('Profile updated.');

        await vi.advanceTimersByTimeAsync(1);
        expect(wrapper.text()).toBe('');
    });

    it.each([
        ['mouseenter', 'mouseleave'],
        ['focusin', 'focusout'],
    ])('holds the countdown between %s and %s', async (hold, release) => {
        vi.useFakeTimers();
        reactivePage.props.flash = { status: 'Post deleted.', error: null };
        const wrapper = mount(FlashBanner);

        await wrapper.trigger(hold);
        await vi.advanceTimersByTimeAsync(60_000);
        expect(wrapper.text()).toBe('Post deleted.');

        await wrapper.trigger(release);
        await vi.advanceTimersByTimeAsync(7_000);
        expect(wrapper.text()).toBe('');
    });

    it('restarts the countdown when a new flash arrives', async () => {
        vi.useFakeTimers();
        reactivePage.props.flash = { status: 'Post deleted.', error: null };
        const wrapper = mount(FlashBanner);

        await vi.advanceTimersByTimeAsync(5_000);
        reactivePage.props.flash = { status: 'Post deleted.', error: null };
        await vi.advanceTimersByTimeAsync(5_000);

        expect(wrapper.text()).toBe('Post deleted.');
    });

    it('keeps an error until it is dismissed', async () => {
        vi.useFakeTimers();
        reactivePage.props.flash = { status: null, error: 'Nope.' };
        const wrapper = mount(FlashBanner);

        await vi.advanceTimersByTimeAsync(60_000);

        expect(wrapper.text()).toBe('Nope.');
    });

    it('shows the same flash message again after a new flash cycle', async () => {
        reactivePage.props.flash = { status: 'Post deleted.', error: null };
        const wrapper = mount(FlashBanner);

        expect(wrapper.text()).toBe('Post deleted.');
        await wrapper.find('button').trigger('click');
        expect(wrapper.text()).toBe('');

        reactivePage.props.flash = { status: 'Post deleted.', error: null };
        await nextTick();

        expect(wrapper.text()).toBe('Post deleted.');
    });

    it('announces an error assertively', () => {
        reactivePage.props.flash = { status: null, error: 'Nope.' };

        expect(mount(FlashBanner).attributes('role')).toBe('alert');
    });
});
