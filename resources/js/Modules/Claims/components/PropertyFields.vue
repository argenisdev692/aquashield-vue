<script setup lang="ts">
/**
 * Step 2: an existing property, or a new one with the same address search as the
 * property form. Picking a match fills the city, state, ZIP and map pin.
 */
import { computed } from 'vue';
import { House } from '@lucide/vue';
import AddressAutocompleteField from '@/Components/Forms/AddressAutocompleteField.vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import type { AddressSelection } from '@/lib/google-maps';
import { ALREADY_ON_PROPERTY, SIGNER_ROLES } from '../definitions';
import type { NewProperty } from '../schemas/claim';
import ChoiceToggle from './ChoiceToggle.vue';
import ClaimPicker from './ClaimPicker.vue';
import ClaimSection from './ClaimSection.vue';
import type { ClaimFormApi } from './formApi';

const {
    form,
    googleMapsApiKey = '',
    editing = false,
} = defineProps<{ form: ClaimFormApi; googleMapsApiKey?: string; editing?: boolean }>();

const ROLE_OPTIONS = [
    { value: ALREADY_ON_PROPERTY, label: 'Already on this property' },
    ...SIGNER_ROLES.map(({ value, label }) => ({ value, label })),
];

const TEXTS = [
    ['address_2', 'Apartment, suite or unit', 255],
    ['city', 'City', 120],
    ['state', 'State', 60],
    ['zip_code', 'ZIP code', 20],
] as const;

const property = computed(() => form.data.new_property);

/* A hand edit of the address: the old map pin no longer describes it. */
const change = (patch: Partial<NewProperty>): void => {
    form.setField('new_property', { ...property.value, latitude: '', longitude: '', ...patch });
    form.clearErrors(['property', 'property_uuid']);
};

const onAddressSelect = (selection: AddressSelection): void => {
    change({
        address: selection.address,
        address_2: '',
        city: selection.city,
        state: selection.state,
        zip_code: selection.zip_code,
        country: 'US',
        latitude: String(selection.latitude ?? ''),
        longitude: String(selection.longitude ?? ''),
    });
};

const setMode = (mode: 'existing' | 'new'): void => {
    form.setField('property_mode', mode);
    form.clearErrors(['property', 'property_uuid', 'customer_role']);
};
</script>

<template>
    <ClaimSection
        :icon="House"
        title="Property"
        description="Where the damage happened. Pick a property or register a new one."
    >
        <ChoiceToggle
            v-if="!editing"
            :model-value="form.data.property_mode"
            label="Property source"
            :options="[
                { value: 'new', label: 'New property' },
                { value: 'existing', label: 'Existing property' },
            ]"
            @update:model-value="setMode"
        />

        <div v-if="form.data.property_mode === 'existing'" class="grid gap-4 sm:grid-cols-2">
            <ClaimPicker
                type="properties"
                name="property_uuid"
                label="Property"
                :model-value="form.data.property_uuid || null"
                :selected-label="form.data.property_label || undefined"
                :error="form.errorFor('property_uuid')"
                placeholder="Choose a property"
                search-placeholder="Search by address…"
                empty-text="No properties found."
                :disabled="form.disabled"
                required
                @update:model-value="(uuid) => form.setField('property_uuid', uuid ?? '')"
                @pick="(option) => form.setField('property_label', option.label)"
            />
            <SelectField
                name="customer_role"
                label="Customer's role on this property"
                :model-value="form.data.customer_role"
                :options="ROLE_OPTIONS"
                :error="form.errorFor('customer_role')"
                hint="Needed when the customer is not on the property yet."
                :disabled="form.disabled"
                @update:model-value="
                    (value) => form.setField('customer_role', String(value ?? ALREADY_ON_PROPERTY))
                "
            />
        </div>
        <div v-else class="grid gap-4 sm:grid-cols-2">
            <div class="sm:col-span-2">
                <AddressAutocompleteField
                    label="Street address"
                    name="property.address"
                    :model-value="property.address"
                    :error="form.errorFor('property.address')"
                    :api-key="googleMapsApiKey"
                    :disabled="form.disabled"
                    placeholder="Start typing a US street address"
                    required
                    @update:model-value="(value: string) => change({ address: value })"
                    @address-select="onAddressSelect"
                />
            </div>
            <TextField
                v-for="[field, label, max] in TEXTS"
                :key="field"
                :name="`property.${field}`"
                :label="label"
                :maxlength="max"
                :model-value="property[field]"
                :error="form.errorFor(`property.${field}`)"
                :disabled="form.disabled"
                @update:model-value="(value) => change({ [field]: value })"
            />
        </div>

        <div class="sm:max-w-48">
            <TextField
                name="number_of_floors"
                label="Number of floors"
                inputmode="numeric"
                :model-value="form.data.number_of_floors"
                :error="form.errorFor('number_of_floors')"
                :disabled="form.disabled"
                @update:model-value="
                    (value) =>
                        form.setField('number_of_floors', value.replace(/\D/g, '').slice(0, 3))
                "
            />
        </div>
    </ClaimSection>
</template>
