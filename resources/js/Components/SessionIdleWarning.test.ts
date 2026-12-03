// @vitest-environment jsdom
import '@/test/observers';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { shallowRef } from 'vue';
import { a11yViolations } from '@/test/a11y';

/**
 * The warning is the only surface that asks for a decision before the server
 * ends the session: it must be a named, focus-holding alertdialog.
 */
const { keepSession, logout } = vi.hoisted(() => ({
    keepSession: vi.fn<() => Promise<void>>(),
    logout: vi.fn<() => void>(),
}));

const visible = shallowRef(true);

vi.mock('@/Modules/Auth/composables/useIdleSession', () => ({
    useIdleSession: () => ({
        visible,
        remainingSeconds: shallowRef(45),
        keeping: shallowRef(false),
        keepError: shallowRef(null),
        keepSession,
        logout,
    }),
}));

import SessionIdleWarning from './SessionIdleWarning.vue';

beforeEach(() => {
    visible.value = true;
    vi.clearAllMocks();
});

enableAutoUnmount(afterEach);

const render = async () => {
    mount(SessionIdleWarning, { attachTo: document.body });
    await flushPromises();

    return document.querySelector<HTMLElement>('[role="alertdialog"]');
};

const press = (label: string): void =>
    Array.from(document.querySelectorAll('button'))
        .find((button) => button.textContent?.trim() === label)
        ?.click();

describe('SessionIdleWarning', () => {
    it('renders a named modal alertdialog', async () => {
        const dialog = await render();

        expect(dialog?.getAttribute('aria-modal')).toBe('true');
        expect(dialog?.getAttribute('aria-labelledby')).toBeTruthy();
        expect(dialog?.textContent).toContain('Signing out in 0:45');
        expect(await a11yViolations(document.body)).toEqual([]);
    });

    it('holds focus and ignores Escape', async () => {
        const dialog = await render();

        expect(dialog?.contains(document.activeElement)).toBe(true);
        document.activeElement?.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
        );
        await flushPromises();

        expect(document.querySelector('[role="alertdialog"]')).not.toBeNull();
    });

    it('keeps the session alive or signs out through its two buttons', async () => {
        await render();

        press('Keep working');
        press('Sign out');

        expect(keepSession).toHaveBeenCalledTimes(1);
        expect(logout).toHaveBeenCalledTimes(1);
    });

    it('renders nothing while the session is healthy', async () => {
        visible.value = false;

        expect(await render()).toBeNull();
    });
});
