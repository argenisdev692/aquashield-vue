// @vitest-environment jsdom
/** Every form with Google autocomplete drops the old apartment when another address is picked. */
import '@/test/observers';
import { PiniaColada } from '@pinia/colada';
import { enableAutoUnmount, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import AddressAutocompleteField from '@/Components/Forms/AddressAutocompleteField.vue';
import { createUnitTracker } from '@/lib/address-unit';
import type { AddressSelection } from '@/lib/google-maps';
import LeadForm from '@/Modules/LeadAppointment/components/LeadForm.vue';
import { emptyLeadFormValues } from '@/Modules/LeadAppointment/schemas/lead';
import { toProfileAddressForm } from '@/Modules/Users/schemas/profileSettings';
import { toUserProfileForm } from '@/Modules/Users/schemas/userProfile';
import CompanyAddressPanel from './CompanyData/components/CompanyAddressPanel.vue';
import AddressSection from './Settings/components/AddressSection.vue';
import UserProfileFields from './Users/components/UserProfileFields.vue';

enableAutoUnmount(afterEach);

const picked = (address: string): AddressSelection => ({
    address,
    formatted_address: address,
    zip_code: '77002',
    city: 'Houston',
    state: 'TX',
    country: 'United States',
    latitude: 29.7,
    longitude: -95.3,
});

const saved = { address: '12 Oak Street', address_2: 'Unit 4', zip_code: '77002' };

const forms: [string, Component, Record<string, unknown>][] = [
    [
        'lead',
        LeadForm,
        {
            values: { ...emptyLeadFormValues, ...saved },
            errors: {},
            options: { regions: [], owners: [] },
            mode: 'edit',
            googleMapsApiKey: 'key',
        },
    ],
    [
        'company',
        CompanyAddressPanel,
        {
            // The panel reads the address block only.
            values: {
                ...saved,
                city: '',
                state: '',
                country: '',
                country_code: '',
                latitude: '',
                longitude: '',
            },
            errors: {},
            apiKey: 'key',
            canUpdate: true,
        },
    ],
    [
        'profile',
        AddressSection,
        { values: { ...toProfileAddressForm(), ...saved }, errors: {}, apiKey: 'key' },
    ],
    [
        'user',
        UserProfileFields,
        {
            data: { ...toUserProfileForm(), ...saved },
            errors: {},
            availability: { username: { state: 'idle' }, email: { state: 'idle' } },
            googleMapsApiKey: 'key',
        },
    ],
];

describe.each(forms)('%s form', (_name, component, props) => {
    const pick = async (address: string) => {
        const wrapper = mount(component, {
            props,
            global: { plugins: [createPinia(), PiniaColada] },
        });

        wrapper.findComponent(AddressAutocompleteField).vm.$emit('addressSelect', picked(address));

        const patches = wrapper.emitted<[Record<string, unknown>]>('change') ?? [];

        return patches[patches.length - 1]?.[0] ?? {};
    };

    it('clears the unit when another address is picked', async () => {
        expect(await pick('900 Main Street')).toMatchObject({ address_2: '' });
    });

    it('keeps it when the saved address is picked again', async () => {
        expect(await pick('12 Oak Street')).not.toHaveProperty('address_2');
    });
});

describe('createUnitTracker', () => {
    it('has nothing to replace before the first pick of an empty form', () => {
        const movedElsewhere = createUnitTracker('', '');

        expect(movedElsewhere(picked('1 A Street'))).toBe(false);
        expect(movedElsewhere(picked('1 a street'))).toBe(false);
        expect(movedElsewhere(picked('2 B Street'))).toBe(true);
    });

    it('reads a ZIP+4 as its five digits', () => {
        expect(createUnitTracker('1 A Street', '77002-1234')(picked('1 A Street'))).toBe(false);
    });
});
