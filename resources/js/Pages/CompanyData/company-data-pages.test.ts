// @vitest-environment jsdom
import '@/test/observers';
import type * as Inertia from '@inertiajs/vue3';
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { put } = vi.hoisted(() => ({
    put: vi.fn<(url: string, options: unknown) => void>(),
}));

vi.mock('@inertiajs/vue3', async (importOriginal) => {
    const actual = await importOriginal<typeof Inertia>();

    return {
        ...actual,
        Head: { render: () => null },
        router: { visit: () => undefined, on: () => () => undefined },
        useForm: (data: Record<string, never>) => Object.assign(actual.useForm(data), { put }),
        usePage: () => ({ url: '/company-data', props: { flash: {} } }),
    };
});

import CompanyAddressPanel from './components/CompanyAddressPanel.vue';
import CompanyHeader from './components/CompanyHeader.vue';
import Edit from './Edit.vue';

enableAutoUnmount(afterEach);
beforeEach(() => {
    put.mockClear();
    window.location.hash = '';
});

const company: Modules.CompanyData.Data.CompanyDataDto = {
    uuid: 'company-uuid',
    updated_at: '2026-11-27T12:00:00Z',
    name: 'Contact',
    company_name: 'AquaShield',
    email: 'contact@example.com',
    description: null,
    phone: null,
    nif_nipc: null,
    nie: null,
    bank_beneficiary: null,
    bank_iban: null,
    bank_bic: null,
    bank_name: null,
    invoice_notes: null,
    address: null,
    address_2: null,
    zip_code: null,
    city: null,
    state: null,
    country: null,
    country_code: null,
    latitude: null,
    longitude: null,
    website: null,
    facebook_link: null,
    instagram_link: null,
    linkedin_link: null,
    twitter_link: null,
    tiktok_link: null,
    logo_path: null,
    logo_white_path: null,
    mark_path: null,
};
const assets = { logo_url: null, logo_white_url: null, mark_url: null, signature_url: null };

const render = async (canUpdate = true) => {
    const wrapper = mount(Edit, {
        attachTo: document.body,
        props: { company, assets, canUpdate, googleMapsApiKey: '' },
    });
    await flushPromises();

    return wrapper;
};

const address: Record<string, string> = {
    address: '123 Main St',
    address_2: '',
    zip_code: '75201',
    city: 'Dallas',
    state: 'TX',
    country: 'United States',
    country_code: 'US',
    latitude: '32.7767',
    longitude: '-96.797',
};

const renderAddress = () =>
    mount(CompanyAddressPanel, {
        attachTo: document.body,
        props: { values: address as never, errors: {}, apiKey: '', canUpdate: true },
    });

describe('CompanyData/Edit', () => {
    it('saves the profile, keeping the draft only on validation errors', async () => {
        const wrapper = await render();

        await wrapper.get('input[name="company_name"]').setValue('AquaShield LLC');
        await wrapper.get('form').trigger('submit');

        expect(put).toHaveBeenCalledWith('/company-data', {
            preserveScroll: true,
            preserveState: 'errors',
        });
    });

    it('keeps every panel mounted so a draft survives a tab switch', async () => {
        const wrapper = await render();

        expect(wrapper.find('input[name="company_name"]').exists()).toBe(true);
        expect(wrapper.find('input[name="bank_iban"]').exists()).toBe(true);
        expect(wrapper.find('input[name="tiktok_link"]').exists()).toBe(true);
    });

    it('is read-only without the update capability', async () => {
        const wrapper = await render(false);

        expect(wrapper.text()).toContain('View-only access.');
        expect(wrapper.get<HTMLInputElement>('input[name="company_name"]').element.disabled).toBe(
            true,
        );
        expect(wrapper.text()).not.toContain('Save changes');
    });
});

describe('CompanyHeader', () => {
    it('never links a website that is not http or https', () => {
        const wrapper = mount(CompanyHeader, {
            props: {
                company: { ...company, website: 'javascript:alert(1)' },
                assets,
                canUpdate: false,
            },
        });

        expect(wrapper.text()).toContain('javascript:alert(1)');
        expect(wrapper.find('a[href^="javascript"]').exists()).toBe(false);
    });
});

describe('CompanyAddressPanel', () => {
    it('clears the coordinates when a derived field is edited by hand', async () => {
        const wrapper = renderAddress();

        await wrapper.get('button[aria-label="Edit city"]').trigger('click');
        await wrapper.get('input[name="city"]').setValue('Austin');

        expect(wrapper.emitted('change')?.at(-1)).toEqual([
            { city: 'Austin', latitude: '', longitude: '' },
        ]);
    });

    it('clears the coordinates when the street line changes', async () => {
        const wrapper = renderAddress();

        await wrapper.get('input[name="address"]').setValue('456 New St');

        expect(wrapper.emitted('change')?.at(-1)).toEqual([
            { address: '456 New St', latitude: '', longitude: '' },
        ]);
    });
});
