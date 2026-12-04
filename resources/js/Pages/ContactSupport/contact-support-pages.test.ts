// @vitest-environment jsdom
import '@/test/observers';
import type * as Inertia from '@inertiajs/vue3';
import { PiniaColada } from '@pinia/colada';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';
import DataTableKit from '@/Components/DataTable/DataTableKit.vue';
import DataTableRowActions from '@/Components/DataTable/DataTableRowActions.vue';
import { a11yViolations } from '@/test/a11y';

const { router } = vi.hoisted(() => ({
    router: {
        delete: vi.fn<(url: string, options: unknown) => void>(),
        post: vi.fn<(url: string, data: unknown, options: unknown) => void>(),
        patch: vi.fn<(url: string, data: unknown, options: unknown) => void>(),
        visit: vi.fn<(url: string) => void>(),
        reload: vi.fn<() => void>(),
        on: () => () => undefined,
    },
}));

vi.mock('@inertiajs/vue3', async (importOriginal) => ({
    ...(await importOriginal<typeof Inertia>()),
    Head: { render: () => null },
    Link: (await import('@/test/inertia')).LinkStub,
    router,
    usePage: () => ({ url: '/contact-supports', props: { flash: {} } }),
}));

import Index from './Index.vue';
import Show from './Show.vue';

enableAutoUnmount(afterEach);
beforeEach(() => {
    vi.clearAllMocks();
    document.body.innerHTML = '';
});

const UUID = '0192f0c0-0000-7000-8000-000000000001';

const row: Modules.ContactSupport.Data.ContactSupportData = {
    uuid: UUID,
    full_name: 'Ada Lovelace',
    email: 'ada@example.com',
    subject: 'Ceiling leak',
    is_read: false,
    created_at: '2026-12-03T10:00:00+00:00',
    deleted_at: null,
};
const deletedRow = { ...row, deleted_at: '2026-12-03T11:00:00+00:00' };

const indexProps = {
    messages: { data: [row], current_page: 1, per_page: 15, total: 1 },
    filters: {
        search: null,
        status: null,
        trashed: false,
        sort: '-created_at',
        page: 1,
        perPage: 15,
    },
    canView: true,
    canUpdate: true,
    canDelete: true,
    canRestore: true,
    canBulkDelete: true,
    canBulkRestore: true,
};

const contact: Modules.ContactSupport.Data.ContactSupportDetailData = {
    ...row,
    phone: '+17135550199',
    message: '<img src=x onerror=alert(1)>\nWater everywhere.',
    sms_consent: true,
    sms_consent_at: '2026-12-03T10:00:00+00:00',
    sms_consent_source: 'website',
    consent_text_version: 'contact-sms-v1',
};
const showProps = { contact, canUpdate: true, canDelete: true, canRestore: false };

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

type VisitOptions = {
    onHttpException: (response: { status: number }) => boolean;
    onFinish: () => void;
};

const actionsOf = (wrapper: Awaited<ReturnType<typeof render>>) =>
    wrapper.findComponent(DataTableRowActions).props('actions');

const run = async (wrapper: Awaited<ReturnType<typeof render>>, label: string) => {
    actionsOf(wrapper).find((action) => action.label === label)!.onSelect!();
    await flushPromises();
};

describe('ContactSupport/Index', () => {
    it('renders the sender, subject and unread state', async () => {
        const wrapper = await render(Index, indexProps);

        expect(wrapper.text()).toContain('Ada Lovelace');
        expect(wrapper.text()).toContain('Ceiling leak');
        expect(wrapper.text()).toContain('Unread');
        expect(await a11yViolations(wrapper.element.parentElement as HTMLElement)).toEqual([]);
    });

    it('marks a row as read', async () => {
        const wrapper = await render(Index, indexProps);

        await run(wrapper, 'Mark as read');

        expect(router.patch).toHaveBeenCalledWith(
            `/contact-supports/${UUID}/read`,
            { read: true },
            expect.objectContaining({ preserveScroll: true }),
        );
    });

    it('sends one write at a time', async () => {
        const wrapper = await render(Index, indexProps);

        await run(wrapper, 'Mark as read');
        wrapper.findComponent(DataTableKit).vm.$emit('bulkDelete', [row]);

        expect(router.post).not.toHaveBeenCalled();

        (router.patch.mock.calls[0]![2] as VisitOptions).onFinish();
        wrapper.findComponent(DataTableKit).vm.$emit('bulkDelete', [row]);

        expect(router.post).toHaveBeenCalledOnce();
    });

    it('confirms a delete first and keeps a rejection inside the dialog', async () => {
        const wrapper = await render(Index, indexProps);

        await run(wrapper, 'Delete');
        expect(router.delete).not.toHaveBeenCalled();
        await click('Delete message');

        expect(router.delete).toHaveBeenCalledWith(
            `/contact-supports/${UUID}`,
            expect.objectContaining({ preserveScroll: true }),
        );

        (router.delete.mock.calls[0]![1] as VisitOptions).onHttpException({ status: 403 });
        await flushPromises();

        expect(document.body.querySelector('[role="dialog"]')?.textContent).toContain('permission');
    });

    it('offers only view and restore for a deleted row', async () => {
        const wrapper = await render(Index, {
            ...indexProps,
            messages: { ...indexProps.messages, data: [deletedRow] },
        });

        expect(actionsOf(wrapper).map((action) => action.label)).toEqual(['View', 'Restore']);
    });

    it.each([
        ['bulkDelete', '/contact-supports/bulk-delete'],
        ['bulkRestore', '/contact-supports/bulk-restore'],
    ])('sends UUIDs for %s and shows a rejection', async (event, url) => {
        const wrapper = await render(Index, indexProps);

        wrapper.findComponent(DataTableKit).vm.$emit(event, [row]);

        expect(router.post).toHaveBeenCalledWith(
            url,
            { uuids: [UUID] },
            expect.objectContaining({ preserveScroll: true }),
        );

        (router.post.mock.calls[0]![2] as VisitOptions).onHttpException({ status: 429 });
        await flushPromises();

        expect(wrapper.text()).toContain('Too many attempts');
    });

    it('shows no write actions without the server capabilities', async () => {
        const wrapper = await render(Index, {
            ...indexProps,
            canUpdate: false,
            canDelete: false,
            canRestore: false,
        });

        expect(actionsOf(wrapper).map((action) => action.label)).toEqual(['View']);
    });

    it('explains an empty inbox', async () => {
        const wrapper = await render(Index, {
            ...indexProps,
            messages: { ...indexProps.messages, data: [], total: 0 },
        });

        expect(wrapper.text()).toContain('No messages yet');
    });
});

describe('ContactSupport/Show', () => {
    it('renders the visitor text as text, never as markup', async () => {
        const wrapper = await render(Show, showProps);

        expect(wrapper.text()).toContain('<img src=x onerror=alert(1)>');
        expect(wrapper.find('img').exists()).toBe(false);
        expect(wrapper.text()).toContain('via website');
        expect(await a11yViolations(wrapper.element.parentElement as HTMLElement)).toEqual([]);
    });

    it('marks the message as read', async () => {
        await render(Show, showProps);

        await click('Mark as read');

        expect(router.patch).toHaveBeenCalledWith(
            `/contact-supports/${UUID}/read`,
            { read: true },
            expect.anything(),
        );
    });

    it('offers only restore for a deleted message', async () => {
        const wrapper = await render(Show, {
            contact: { ...contact, deleted_at: deletedRow.deleted_at },
            canUpdate: false,
            canDelete: false,
            canRestore: true,
        });

        expect(wrapper.text()).not.toContain('Mark as read');

        await click('Restore');

        expect(router.patch).toHaveBeenCalledWith(
            `/contact-supports/${UUID}/restore`,
            {},
            expect.anything(),
        );
    });
});
