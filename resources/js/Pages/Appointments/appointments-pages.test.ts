// @vitest-environment jsdom
import '@/test/observers';
import type * as Inertia from '@inertiajs/vue3';
import { PiniaColada } from '@pinia/colada';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';
import DataTableRowActions from '@/Components/DataTable/DataTableRowActions.vue';

const { router, post, transformed, forms } = vi.hoisted(() => ({
    forms: { last: null as null | { setError: (field: string, message: string) => void } },
    router: {
        delete: vi.fn<(url: string, options: unknown) => void>(),
        post: vi.fn<(url: string, data: unknown, options: unknown) => void>(),
        patch: vi.fn<(url: string, data: unknown, options: unknown) => void>(),
        visit: vi.fn<(url: string) => void>(),
        reload: vi.fn<() => void>(),
        on: () => () => undefined,
    },
    post: vi.fn<(url: string, options: unknown) => void>(),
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
            forms.last = form;

            return Object.assign(form, {
                post,
                transform: (callback: (values: unknown) => unknown) => {
                    transformed.payload = callback(form.data());

                    return form;
                },
            });
        },
        usePage: () => ({ url: '/appointments', props: { flash: {}, authPermissions: [] } }),
    };
});

vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/http')>()),
    requestJson: () => Promise.resolve({ views: [] }),
}));

import Edit from './Edit.vue';
import Index from './Index.vue';
import Show from './Show.vue';

enableAutoUnmount(afterEach);
beforeEach(() => {
    vi.clearAllMocks();
    document.body.innerHTML = '';
});

const appointment = {
    uuid: 'visit-1',
    lead_uuid: 'lead-1',
    customer_name: 'Ada Lovelace',
    customer_phone: '+12145550100',
    customer_email: null,
    kind: 'inspection',
    status: 'scheduled',
    region: 'dallas',
    timezone: 'America/Chicago',
    address_line: '123 Main St',
    starts_at: '2026-12-10T15:00:00+00:00',
    ends_at: '2026-12-10T16:00:00+00:00',
    starts_at_local: '2026-12-10T09:00:00-06:00',
    ends_at_local: '2026-12-10T10:00:00-06:00',
    previous_starts_at: null,
    google_event_id: null,
    notes: null,
    cancel_reason: null,
    created_at: '2026-12-01T10:00:00+00:00',
    deleted_at: null,
};

const showProps = {
    appointment,
    canUpdate: true,
    canDelete: true,
    canRestore: true,
    canViewLead: true,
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

describe('Appointments pages', () => {
    /*
     * The fixture visit is on 2026-12-10 and the form refuses a past slot, so the
     * clock is pinned before it. Only `Date` is faked: timers and promises keep
     * running, or `flushPromises` would hang.
     */
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'] });
        vi.setSystemTime(new Date('2026-12-05T12:00:00Z'));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('offers only the actions legal for a completed visit', async () => {
        const wrapper = await render(Index, {
            rows: [{ ...appointment, status: 'completed' }],
            total: 1,
            options: { statuses: [], kinds: [], regions: [] },
            canCreate: true,
            canView: true,
            canUpdate: true,
            canDelete: true,
            canRestore: true,
            canExport: true,
            canBulkDelete: true,
            canBulkRestore: true,
        });

        const labels = wrapper
            .findComponent(DataTableRowActions)
            .props('actions')
            .map((action) => action.label);

        expect(labels).toEqual(['View', 'Delete']);
    });

    it('confirms a scheduled visit and keeps the delete behind a dialog', async () => {
        await render(Show, showProps);

        await click('Confirm visit');
        expect(router.post).toHaveBeenCalledWith(
            '/appointments/visit-1/confirm',
            {},
            expect.objectContaining({ preserveScroll: true }),
        );

        await click('Delete');
        expect(router.delete).not.toHaveBeenCalled();
        await click('Delete appointment');
        expect(router.delete).toHaveBeenCalledWith('/appointments/visit-1', expect.anything());
    });

    it('prints a server slot refusal once, under the time field', async () => {
        const wrapper = await render(Edit, { appointment });
        const refusal = 'That slot is outside the office hours.';

        forms.last?.setError('starts_at', refusal);
        await flushPromises();

        expect(wrapper.text().split(refusal)).toHaveLength(2);
        expect(wrapper.get('[name="time"]').attributes('aria-invalid')).toBe('true');
        expect(wrapper.get('[name="date"]').attributes('aria-invalid')).toBeUndefined();
    });

    it('prints a client past-date error once and no summary repeats it', async () => {
        // The picker cannot select a past day, so the day passes under the form instead:
        // the visit is on 2026-12-10 and the clock moves to the 12th.
        vi.setSystemTime(new Date('2026-12-12T12:00:00Z'));
        const wrapper = await render(Edit, { appointment });

        await wrapper.get('textarea[name="reason"]').setValue('Customer asked for a later day');
        await wrapper.get('form').trigger('submit');
        await flushPromises();

        expect(wrapper.text().split('Choose today or a later date')).toHaveLength(2);
        expect(wrapper.text()).not.toContain('Please fix the following');
        expect(post).not.toHaveBeenCalled();
    });

    it('sends the new slot as one wall-clock value with the reason', async () => {
        const wrapper = await render(Edit, { appointment });

        await wrapper.get('textarea[name="reason"]').setValue('Customer asked for a later day');
        await wrapper.get('form').trigger('submit');

        expect(transformed.payload).toEqual({
            starts_at: '2026-12-10 09:00',
            duration_minutes: 60,
            reason: 'Customer asked for a later day',
        });
        expect(post).toHaveBeenCalledWith(
            '/appointments/visit-1/reschedule',
            expect.objectContaining({ preserveScroll: true }),
        );
    });
});
