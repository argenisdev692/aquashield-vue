// @vitest-environment jsdom
import '@/test/observers';
import { PiniaColada } from '@pinia/colada';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { a11yViolations } from '@/test/a11y';

const { requestJson, page } = vi.hoisted(() => ({
    requestJson: vi.fn<(path: string) => Promise<unknown>>(),
    page: { props: { authPermissions: [] as string[] } },
}));

vi.mock('@inertiajs/vue3', async () => ({
    Link: (await import('@/test/inertia')).LinkStub,
    usePage: () => page,
}));
vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    requestJson,
}));

import HeaderFeeds from './HeaderFeeds.vue';

enableAutoUnmount(afterEach);
beforeEach(() => {
    document.body.innerHTML = '';
    page.props.authPermissions = [
        'VIEW_ANY_LEAD',
        'VIEW_LEAD',
        'VIEW_ANY_CONTACT_SUPPORT',
        'VIEW_CONTACT_SUPPORT',
    ];
    requestJson.mockReset().mockImplementation(async (path) =>
        path === '/leads/new-summary'
            ? { count: 12, latest: [{ uuid: 'l1', full_name: 'Grace Hopper', created_at: null }] }
            : {
                  count: 2,
                  latest: [
                      { uuid: 'c1', full_name: 'Ada Lovelace', subject: 'Leak', created_at: null },
                  ],
              },
    );
});

const render = async () => {
    const wrapper = mount(HeaderFeeds, {
        attachTo: document.body,
        global: { plugins: [createPinia(), PiniaColada] },
    });
    await flushPromises();

    return wrapper;
};

const trigger = (label: string) =>
    document.body.querySelector<HTMLButtonElement>(`button[aria-label^="${label}"]`);

describe('HeaderFeeds', () => {
    it('badges each icon with its own total', async () => {
        await render();

        expect(trigger('New leads')?.getAttribute('aria-label')).toBe('New leads, 12 new');
        expect(trigger('Contact inbox')?.getAttribute('aria-label')).toBe(
            'Contact inbox, 2 unread',
        );
        expect(trigger('New leads')?.textContent?.trim()).toBe('9+');
    });

    it('lists the latest messages with a way into the inbox', async () => {
        await render();

        trigger('Contact inbox')!.click();
        await flushPromises();

        const hrefs = [...document.body.querySelectorAll('a')].map((a) => a.getAttribute('href'));
        expect(document.body.textContent).toContain('Ada Lovelace');
        expect(hrefs).toEqual(['/contact-supports/c1', '/contact-supports']);
        expect(await a11yViolations(document.body)).toEqual([]);
    });

    it('does not link a record the account cannot open', async () => {
        page.props.authPermissions = ['VIEW_ANY_CONTACT_SUPPORT'];
        await render();

        trigger('Contact inbox')!.click();
        await flushPromises();

        const hrefs = [...document.body.querySelectorAll('a')].map((a) => a.getAttribute('href'));
        expect(hrefs).toEqual(['/contact-supports']);
    });

    it('shows no icon, and asks for nothing, without the permissions', async () => {
        page.props.authPermissions = [];
        await render();

        expect(document.body.querySelectorAll('button')).toHaveLength(0);
        expect(requestJson).not.toHaveBeenCalled();
    });
});
