<script setup lang="ts">
/** The identity and address fields shared by Create and Edit. */
import AddressAutocompleteField from '@/Components/Forms/AddressAutocompleteField.vue';
import DateField from '@/Components/Forms/DateField.vue';
import PersonNameField from '@/Components/Forms/PersonNameField.vue';
import PhoneField from '@/Components/Forms/PhoneField.vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import { createUnitTracker } from '@/lib/address-unit';
import { todayLocalIso } from '@/lib/date';
import type { FormErrorMap } from '@/lib/forms';
import type { AddressSelection } from '@/lib/google-maps';
import type { FieldAvailability } from '@/Modules/Users/composables/useUserAvailability';
import { isGender } from '@/Modules/Users/schemas/profileFields';
import type { UpdateUserForm } from '@/Modules/Users/schemas/userProfile';
import AvailabilityField from './AvailabilityField.vue';

const {
    data,
    errors,
    availability,
    googleMapsApiKey = '',
    disabled = false,
} = defineProps<{
    data: UpdateUserForm;
    errors: FormErrorMap;
    availability: { username: FieldAvailability; email: FieldAvailability };
    googleMapsApiKey?: string;
    disabled?: boolean;
}>();

const emit = defineEmits<{
    change: [patch: Partial<UpdateUserForm>];
    blur: [key: keyof UpdateUserForm];
}>();

const set = <K extends keyof UpdateUserForm>(key: K, value: UpdateUserForm[K]): void =>
    emit('change', { [key]: value } as Partial<UpdateUserForm>);

// The viewer's day, matching the schema's own `todayLocalIso()`.
const TODAY = todayLocalIso();

const GENDERS = [
    { value: 'male', label: 'Male' },
    { value: 'female', label: 'Female' },
    { value: 'other', label: 'Other' },
];

const picksAnotherPlace = createUnitTracker(data.address, data.zip_code);

const onAddressSelect = (selection: AddressSelection): void =>
    emit('change', {
        address: selection.address,
        ...(picksAnotherPlace(selection) ? { address_2: '' } : {}),
        zip_code: selection.zip_code,
        city: selection.city,
        state: selection.state,
        country: selection.country,
        latitude: selection.latitude,
        longitude: selection.longitude,
    });

const PLAIN_FIELDS = [
    { key: 'address_2', label: 'Address line 2', autocomplete: 'address-line2' },
    { key: 'zip_code', label: 'ZIP code', autocomplete: 'postal-code' },
    { key: 'city', label: 'City', autocomplete: 'address-level2' },
    { key: 'state', label: 'State', autocomplete: 'address-level1' },
    { key: 'country', label: 'Country', autocomplete: 'country' },
] as const;

const setGender = (value: string | number | null): void => {
    const next = typeof value === 'string' ? value : null;

    set('gender', isGender(next) ? next : null);
};
</script>

<template>
    <div class="grid gap-4 sm:grid-cols-2">
        <PersonNameField
            label="First name"
            name="first_name"
            required
            autocomplete="given-name"
            :model-value="data.first_name"
            :error="errors.first_name"
            :disabled="disabled"
            @update:model-value="set('first_name', $event)"
            @blur="emit('blur', 'first_name')"
        />
        <PersonNameField
            label="Last name"
            name="last_name"
            autocomplete="family-name"
            :model-value="data.last_name"
            :error="errors.last_name"
            :disabled="disabled"
            @update:model-value="set('last_name', $event)"
            @blur="emit('blur', 'last_name')"
        />
        <AvailabilityField
            label="Username"
            name="username"
            hint="Optional. 3–20 characters, lowercase."
            autocomplete="username"
            :model-value="data.username"
            :error="errors.username"
            :availability="availability.username"
            :disabled="disabled"
            @update:model-value="set('username', $event)"
            @blur="emit('blur', 'username')"
        />
        <AvailabilityField
            label="Email"
            name="email"
            type="email"
            required
            autocomplete="email"
            :model-value="data.email"
            :error="errors.email"
            :availability="availability.email"
            :disabled="disabled"
            @update:model-value="set('email', $event)"
            @blur="emit('blur', 'email')"
        />
        <PhoneField
            label="Phone"
            name="phone"
            :model-value="data.phone"
            :error="errors.phone"
            :disabled="disabled"
            @update:model-value="set('phone', $event)"
            @blur="emit('blur', 'phone')"
        />
        <DateField
            label="Date of birth"
            name="date_of_birth"
            :max="TODAY"
            :model-value="data.date_of_birth || null"
            :error="errors.date_of_birth"
            :disabled="disabled"
            @update:model-value="set('date_of_birth', $event ?? '')"
            @blur="emit('blur', 'date_of_birth')"
        />
        <div class="sm:col-span-2">
            <AddressAutocompleteField
                v-if="googleMapsApiKey !== ''"
                label="Address"
                name="address"
                :api-key="googleMapsApiKey"
                :model-value="data.address"
                :error="errors.address"
                :disabled="disabled"
                @update:model-value="set('address', $event)"
                @address-select="onAddressSelect"
                @blur="emit('blur', 'address')"
            />
            <TextField
                v-else
                label="Address"
                name="address"
                autocomplete="address-line1"
                :model-value="data.address"
                :error="errors.address"
                :disabled="disabled"
                @update:model-value="set('address', $event)"
                @blur="emit('blur', 'address')"
            />
        </div>
        <TextField
            v-for="field in PLAIN_FIELDS"
            :key="field.key"
            :label="field.label"
            :name="field.key"
            :autocomplete="field.autocomplete"
            :model-value="data[field.key]"
            :error="errors[field.key]"
            :disabled="disabled"
            @update:model-value="set(field.key, $event)"
            @blur="emit('blur', field.key)"
        />
        <SelectField
            label="Gender"
            name="gender"
            placeholder="Not specified"
            :options="GENDERS"
            :model-value="data.gender"
            :error="errors.gender"
            :disabled="disabled"
            @update:model-value="setGender"
            @blur="emit('blur', 'gender')"
        />
    </div>
</template>
