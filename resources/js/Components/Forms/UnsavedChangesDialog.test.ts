// @vitest-environment jsdom
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { shallowRef } from 'vue';
import type { NavigationGuard } from '@/lib/leave-guard';
import UnsavedChangesDialog from './UnsavedChangesDialog.vue';

enableAutoUnmount(afterEach);

const render = async () => {
    const guard: NavigationGuard = {
        pendingUrl: shallowRef('/leads'),
        confirmLeave: vi.fn<() => void>(),
        cancelLeave: vi.fn<() => void>(),
    };
    mount(UnsavedChangesDialog, { attachTo: document.body, props: { guard } });
    await flushPromises();

    return guard;
};

const click = (label: string): void => {
    const button = Array.from(document.querySelectorAll('button')).find(
        (candidate) => candidate.textContent?.trim() === label,
    );

    if (!button) {
        throw new Error(`No button labelled ${label}`);
    }

    button.click();
};

describe('UnsavedChangesDialog', () => {
    it('continues the pending navigation when the draft is discarded', async () => {
        const guard = await render();

        click('Discard changes');

        expect(guard.confirmLeave).toHaveBeenCalledTimes(1);
        expect(guard.cancelLeave).not.toHaveBeenCalled();
    });

    it('cancels the navigation when the user keeps editing', async () => {
        const guard = await render();

        click('Cancel');

        expect(guard.cancelLeave).toHaveBeenCalledTimes(1);
        expect(guard.confirmLeave).not.toHaveBeenCalled();
    });
});
