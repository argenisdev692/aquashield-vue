// @vitest-environment jsdom
import '@/test/observers';
import type * as Inertia from '@inertiajs/vue3';
import { PiniaColada } from '@pinia/colada';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import type { Component } from 'vue';

const { router, post, requestJson, transformed } = vi.hoisted(() => ({
    router: {
        delete: vi.fn<(url: string, options: unknown) => void>(),
        visit: vi.fn<(url: string) => void>(),
        reload: vi.fn<(options: unknown) => void>(),
        on: () => () => undefined,
    },
    post: vi.fn<(url: string, options: unknown) => void>(),
    requestJson: vi.fn<(url: string, options?: unknown) => Promise<unknown>>(),
    transformed: { payload: undefined as unknown },
}));

vi.mock('@inertiajs/vue3', async (importOriginal) => {
    const actual = await importOriginal<typeof Inertia>();

    return {
        ...actual,
        Head: { render: () => null },
        Link: (await import('@/test/inertia')).LinkStub,
        router,
        useForm: (data: Record<string, never>) => {
            const form = actual.useForm(data);

            return Object.assign(form, {
                post,
                transform: (callback: (values: unknown) => unknown) => {
                    transformed.payload = callback(form.data());

                    return form;
                },
            });
        },
        usePage: () => ({ url: '/availability', props: { flash: {} } }),
    };
});

vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/http')>()),
    requestJson,
}));

import Create from './Create.vue';
import Index from './Index.vue';

enableAutoUnmount(afterEach);

const day = (date: string, source = 'company_rule') => ({
    date,
    is_open: true,
    source,
    reason: null,
    windows: [{ start: '08:00', end: '17:00' }],
});

beforeEach(() => {
    vi.clearAllMocks();
    document.body.innerHTML = '';
    requestJson.mockImplementation(async (url) =>
        url.startsWith('/availability/calendar')
            ? { data: [day('2026-12-01'), day('2026-12-02', 'company_exception')] }
            : { purged: 1, created: 2 },
    );
});

const indexProps = {
    rows: [],
    total: 0,
    rules: [],
    trashedRules: [],
    trashedRulesLimited: false,
    options: { availability: [], sources: [], recordStates: [] },
    calendar: {
        from: '2026-12-01',
        to: '2026-12-31',
        today: '2026-12-01',
        timezone: 'America/Chicago',
        maxDays: 60,
    },
    canCreate: true,
    canUpdate: false,
    canDelete: true,
    canRestore: true,
    canExport: true,
    canBulkDelete: true,
    canBulkRestore: true,
    canViewCalendar: true,
    canCreateRule: true,
    canUpdateRule: true,
    canDeleteRule: true,
    canRestoreRule: true,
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

describe('Availability pages', () => {
    it('opens only the days a create-only editor can change', async () => {
        const wrapper = await render(Index, indexProps);

        expect(wrapper.get('[data-date="2026-12-02"]').element.tagName).toBe('DIV');
        await wrapper.get('button[data-date="2026-12-01"]').trigger('click');

        expect(router.visit).toHaveBeenCalledWith('/availability/create?date=2026-12-01');
    });

    describe('a day that is over', () => {
        beforeEach(() => {
            requestJson.mockImplementation(async () => ({
                data: [
                    day('2026-12-01', 'company_exception'),
                    day('2026-12-02'),
                    day('2026-12-03'),
                ],
            }));
        });

        const today = { ...indexProps.calendar, today: '2026-12-03' };
        const tag = (wrapper: Awaited<ReturnType<typeof render>>, date: string): string =>
            wrapper.get(`[data-date="${date}"]`).element.tagName;

        it('cannot get a new closure, but an editor still opens its existing exception', async () => {
            const wrapper = await render(Index, {
                ...indexProps,
                calendar: today,
                canUpdate: true,
            });

            expect(tag(wrapper, '2026-12-01')).toBe('BUTTON'); // past, has an exception
            expect(tag(wrapper, '2026-12-02')).toBe('DIV'); // past, plain
            expect(tag(wrapper, '2026-12-03')).toBe('BUTTON'); // today
        });

        it('opens nothing before today for a create-only editor', async () => {
            const wrapper = await render(Index, { ...indexProps, calendar: today });

            expect(tag(wrapper, '2026-12-01')).toBe('DIV');
            expect(tag(wrapper, '2026-12-02')).toBe('DIV');
            expect(tag(wrapper, '2026-12-03')).toBe('BUTTON');
        });
    });

    it('asks for the next month when the arrow is pressed', async () => {
        const wrapper = await render(Index, indexProps);

        await wrapper.get('button[aria-label="Next month"]').trigger('click');
        await flushPromises();

        expect(requestJson.mock.calls.at(-1)![0]).toContain('from=2027-01-01&to=2027-01-31');
    });

    it('keeps the page when the calendar feed fails', async () => {
        requestJson.mockRejectedValue(new Error('boom'));

        const wrapper = await render(Index, indexProps);

        expect(wrapper.text()).toContain('The company calendar could not be loaded.');
        expect(wrapper.text()).toContain('Weekly opening hours');
    });

    it('reports a holiday sync and reloads what it changed', async () => {
        const wrapper = await render(Index, indexProps);

        await click('Sync holidays');

        expect(wrapper.text()).toContain(
            '2 holiday days written for the current and next year, replacing 1 previous row.',
        );
        expect(router.reload).toHaveBeenCalled();
    });

    it('sends no window for a closed day', async () => {
        // The form refuses past days, so the day it sends must stay in the future.
        vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-01T18:00:00Z') });
        onTestFinished(() => void vi.useRealTimers());
        const wrapper = await render(Create, {
            defaults: { date: '2026-12-24', is_available: false },
            timezone: 'America/Chicago',
        });

        await wrapper.get('form').trigger('submit');

        expect(transformed.payload).toEqual({
            date: '2026-12-24',
            is_available: false,
            start_time: null,
            end_time: null,
            reason: null,
        });
        expect(post).toHaveBeenCalledWith('/availability', expect.anything());
    });
});
