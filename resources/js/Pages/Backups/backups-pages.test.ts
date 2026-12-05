// @vitest-environment jsdom
import { propOf } from '@/test/props';
import '@/test/observers';
import type * as Inertia from '@inertiajs/vue3';
import { PiniaColada } from '@pinia/colada';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';
import DataTableKit from '@/Components/DataTable/DataTableKit.vue';

const { router, requestJson, pageProps } = vi.hoisted(() => ({
    router: {
        delete: vi.fn<(url: string, options: unknown) => void>(),
        patch: vi.fn<(url: string, data: unknown, options: unknown) => void>(),
        visit: vi.fn<(url: string) => void>(),
        reload: vi.fn<() => void>(),
        on: () => () => undefined,
    },
    requestJson: vi.fn<(url: string) => Promise<unknown>>(),
    pageProps: { flash: {}, runStatus: { status: 'idle', updated_at: null } },
}));

vi.mock('@inertiajs/vue3', async (importOriginal) => ({
    ...(await importOriginal<typeof Inertia>()),
    Head: { render: () => null },
    Link: (await import('@/test/inertia')).LinkStub,
    router,
    usePage: () => ({ url: '/backups', props: pageProps }),
}));

vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/http')>()),
    requestJson,
}));

import Index from './Index.vue';
import Show from './Show.vue';

enableAutoUnmount(afterEach);
beforeEach(() => {
    vi.clearAllMocks();
    requestJson.mockResolvedValue({ views: [] });
    pageProps.runStatus.status = 'idle';
    document.body.innerHTML = '';
});

const backup = {
    uuid: 'backup-1',
    filename: 'aquashield-2026-12-01.zip',
    disk: 'r2',
    taken_at: '2026-12-01T03:00:00+00:00',
    size_bytes: 1024,
    size_human: '1 KB',
    age_days: 2,
    is_newest: false,
    is_trashed: false,
};
const can = {
    create: true,
    delete: true,
    bulk_delete: true,
    restore: true,
    bulk_restore: true,
    download: true,
    export: true,
    view: true,
};

const render = async (component: Component, props: Record<string, unknown>) => {
    const wrapper = mount(component, {
        attachTo: document.body,
        props,
        global: { plugins: [createPinia(), PiniaColada] },
    });
    await flushPromises();

    return wrapper;
};

const click = async (label: string): Promise<void> => {
    const match = [...document.body.querySelectorAll('button')].find(
        (element) => element.textContent?.trim() === label,
    );

    if (match === undefined) {
        throw new Error(`No button labelled ${label}`);
    }

    match.click();
    await flushPromises();
};

const indexProps = {
    rows: [backup],
    total: 1,
    currentPage: 7,
    disks: ['r2'],
    can,
};

type CancelOptions = {
    onCancelToken: (token: { cancel: () => void }) => void;
    onCancel: () => void;
    onHttpException: (response: { status: number }) => boolean;
};

describe('Backups/Index', () => {
    it('shows the server page and the active-only default', async () => {
        const wrapper = await render(Index, indexProps);

        expect(propOf(wrapper.findComponent(DataTableKit), 'page')).toBe(7);
        expect(wrapper.text()).toContain('Active archives only.');
    });

    it('opens the live status of a run that is already in progress', async () => {
        pageProps.runStatus.status = 'running';
        await render(Index, indexProps);

        await click('Run backup');

        expect(document.body.textContent).toContain('Backup running');
        expect(requestJson).not.toHaveBeenCalledWith('/backups/run', expect.anything());
    });
});

describe('Backups/Show', () => {
    const props = { backup, activities: [], quarantineDays: 30, can };

    it('confirms before quarantining and keeps a rejection inside the dialog', async () => {
        await render(Show, props);

        await click('Quarantine');
        expect(router.delete).not.toHaveBeenCalled();
        [...document.body.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')]
            .find((button) => button.textContent?.trim() === 'Quarantine')!
            .click();
        (router.delete.mock.calls[0]![1] as CancelOptions).onHttpException({ status: 403 });
        await flushPromises();

        expect(
            document.body.querySelector('[role="dialog"] [role="alert"]')?.textContent,
        ).toContain('permission');
    });

    it('cancels a stalled restore after the deadline', async () => {
        vi.useFakeTimers();
        const cancel = vi.fn<() => void>();
        const wrapper = mount(Show, {
            attachTo: document.body,
            props: { ...props, backup: { ...backup, is_trashed: true } },
        });

        await wrapper
            .findAll('button')
            .find((button) => button.text() === 'Restore archive')!
            .trigger('click');
        const options = router.patch.mock.calls[0]![2] as CancelOptions;
        options.onCancelToken({ cancel });
        await vi.advanceTimersByTimeAsync(30_000);
        options.onCancel();
        await wrapper.vm.$nextTick();

        expect(cancel).toHaveBeenCalledTimes(1);
        expect(wrapper.text()).toContain('The request timed out.');
        vi.useRealTimers();
    });
});
