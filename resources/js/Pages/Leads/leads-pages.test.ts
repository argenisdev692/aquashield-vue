// @vitest-environment jsdom
import '@/test/observers';
import { PiniaColada } from '@pinia/colada';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';
import { a11yViolations } from '@/test/a11y';

interface VisitOptions {
    onError?: (errors: Record<string, string>) => void;
    onFinish?: () => void;
}

const { destroy } = vi.hoisted(() => ({
    destroy: vi.fn<(url: string, options: VisitOptions) => void>(),
}));

vi.mock('@inertiajs/vue3', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@inertiajs/vue3')>()),
    Head: { render: () => null },
    Link: (await import('@/test/inertia')).LinkStub,
    router: {
        delete: destroy,
        visit: () => undefined,
        post: () => undefined,
        reload: () => undefined,
        on: () => () => undefined,
    },
    usePage: () => ({ url: '/leads', props: { flash: {}, authPermissions: [] } }),
}));

vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/http')>()),
    requestJson: vi.fn<() => Promise<unknown>>(() => Promise.resolve({ views: [] })),
}));

import Board from './Board.vue';
import Create from './Create.vue';
import Edit from './Edit.vue';
import Index from './Index.vue';
import Show from './Show.vue';

enableAutoUnmount(afterEach);

const lead = {
    uuid: 'lead-1',
    first_name: 'Ada',
    last_name: 'Lovelace',
    full_name: 'Ada Lovelace',
    company_name: null,
    email: 'ada@example.test',
    phone: '+12145550100',
    address: null,
    address2: null,
    address_line: '',
    city: 'Dallas',
    state: 'TX',
    zip_code: null,
    region: 'dallas',
    source: 'manual',
    source_detail: null,
    status: 'new',
    owner_uuid: null,
    owner_name: null,
    damage_description: null,
    insurance_property: false,
    intent_to_claim: null,
    insurance_carrier: null,
    claim_number: null,
    is_emergency: true,
    is_spam: false,
    spam_score: 0,
    follow_up_date: null,
    inspection_date: null,
    inspection_time: null,
    inspection_status: null,
    additional_note: null,
    notes: null,
    attribution: null,
    preferred_language: 'en',
    latitude: null,
    longitude: null,
    last_contacted_at: null,
    created_at: '2026-11-01T12:00:00+00:00',
    deleted_at: null,
};

const render = async (page: Component, props: Record<string, unknown>) => {
    const wrapper = mount(page, {
        attachTo: document.body,
        props,
        global: { plugins: [createPinia(), PiniaColada] },
    });
    await flushPromises();

    return wrapper;
};

const options = { statuses: [], sources: [], regions: [], owners: [] };
const showProps = {
    lead,
    activities: [],
    transitions: { new: ['contacted'] },
    canUpdate: true,
    canDelete: true,
    canRestore: true,
};

describe('Leads pages', () => {
    it('lists the rows with their stage and the create action', async () => {
        const wrapper = await render(Index, {
            rows: [lead],
            total: 1,
            options,
            canCreate: true,
            canView: true,
            canUpdate: true,
            canExport: true,
            canBulkDelete: true,
            canBulkRestore: true,
        });

        expect(wrapper.text()).toContain('Ada Lovelace');
        expect(wrapper.text()).toContain('New');
        expect(wrapper.find('a[href="/leads/create"]').exists()).toBe(true);
    });

    it('renders the board page with its total', async () => {
        const wrapper = await render(Board, {
            columns: [{ status: 'new', label: 'New', total: 0, leads: [] }],
            transitions: {},
            canUpdate: true,
            canCreate: true,
            canView: true,
        });

        expect(wrapper.get('h1').text()).toBe('Leads pipeline');
    });

    it('strips characters a name cannot hold, also from the visible input', async () => {
        const wrapper = await render(Create, { options, googleMapsApiKey: '' });
        const input = wrapper.get<HTMLInputElement>('input[name="first_name"]');

        await input.setValue('Ann');
        await input.setValue('Ann3');

        expect(input.element.value).toBe('Ann');
    });

    it('seeds the edit form from the lead', async () => {
        const wrapper = await render(Edit, { lead, options, googleMapsApiKey: '' });

        expect(wrapper.get<HTMLInputElement>('input[name="first_name"]').element.value).toBe('Ada');
        expect(wrapper.get<HTMLInputElement>('input[name="region"]').element.value).toBe('Dallas');
    });

    it('shows a rejected delete inside the open dialog', async () => {
        const wrapper = await render(Show, showProps);

        await wrapper
            .findAll('button')
            .find((candidate) => candidate.text() === 'Delete')!
            .trigger('click');
        await flushPromises();

        const confirm = [...document.querySelectorAll('button')].find(
            (candidate) => candidate.textContent?.trim() === 'Delete lead',
        )!;
        confirm.click();
        destroy.mock.calls[0]![1].onError?.({ lead: 'This lead has a scheduled visit.' });
        destroy.mock.calls[0]![1].onFinish?.();
        await flushPromises();

        expect(document.querySelector('[role="dialog"] [role="alert"]')?.textContent?.trim()).toBe(
            'This lead has a scheduled visit.',
        );
    });

    it('has no structural accessibility violations on the lead file', async () => {
        await render(Show, showProps);

        expect(await a11yViolations(document.body)).toEqual([]);
    });
});
