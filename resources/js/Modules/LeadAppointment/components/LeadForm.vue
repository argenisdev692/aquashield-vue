<script lang="ts">
type Option = { value: string; label: string };

/** Only the catalogs this form renders; a page may pass the wider option set. */
export type LeadFormOptions = {
    regions: Option[];
    owners: Modules.LeadAppointment.Application.Dtos.AssignableOwnerData[];
};
</script>

<script setup lang="ts">
/**
 * The lead create/edit fields. The pages and the dashboard modal share one
 * contract, so a field is added once. The parent owns the draft: this component
 * reads `values` and reports patches.
 */
import { computed } from 'vue';
import AddressAutocompleteField from '@/Components/Forms/AddressAutocompleteField.vue';
import CheckboxField from '@/Components/Forms/CheckboxField.vue';
import DatePickerField from '@/Components/Forms/DatePickerField.vue';
import PhoneField from '@/Components/Forms/PhoneField.vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import PersonNameField from '@/Components/Forms/PersonNameField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import { createUnitTracker } from '@/lib/address-unit';
import type { FormErrorMap } from '@/lib/forms';
import type { AddressSelection } from '@/lib/google-maps';
import { todayIso } from '@/lib/date';
import { regionForAddress, regionLabel, regionTimezone } from '@/lib/regions';
import type { LeadFormValues } from '../schemas/lead';

const {
    values,
    errors,
    options,
    mode,
    googleMapsApiKey,
    showPreferredLanguage = true,
    showCompany = true,
} = defineProps<{
    values: LeadFormValues;
    errors: FormErrorMap;
    options: LeadFormOptions;
    mode: 'create' | 'edit';
    /** Browser key from the server page props. Public by design. */
    googleMapsApiKey: string;
    /** The dashboard quick-add hides the office-only language preference. */
    showPreferredLanguage?: boolean;
    /** The quick-add asks for the person only. */
    showCompany?: boolean;
}>();

const emit = defineEmits<{
    change: [patch: Partial<LeadFormValues>];
    blur: [key: keyof LeadFormValues];
}>();

const update = (patch: Partial<LeadFormValues>): void => emit('change', patch);

/* The picker hint behind the schema's rule: today in the lead's region zone. */
const today = computed(() => todayIso(regionTimezone(values.region) ?? undefined));
const inspectionIsOver = computed(
    () => values.inspection_status === 'completed' || values.inspection_status === 'declined',
);

const LANGUAGES = [
    { value: 'en', label: 'English' },
    { value: 'es', label: 'Spanish' },
];

const INSPECTION_STATUSES = [
    { value: 'pending', label: 'Pending' },
    { value: 'confirmed', label: 'Confirmed' },
    { value: 'completed', label: 'Completed' },
    { value: 'declined', label: 'Declined' },
] as const;

const ownerOptions = computed(() =>
    options.owners.map((owner) => ({ value: owner.uuid, label: owner.name })),
);

const picksAnotherPlace = createUnitTracker(values.address, values.zip_code);

/*
 * Google returns the street line only: apartment, suite and unit numbers stay
 * manual, and the old one is cleared when another address is picked.
 */
const onAddressSelect = (selection: AddressSelection): void => {
    update({
        address: selection.address,
        ...(picksAnotherPlace(selection) ? { address_2: '' } : {}),
        city: selection.city === '' ? values.city : selection.city,
        state:
            selection.state === 'TX' || selection.state === 'FL' ? selection.state : values.state,
        zip_code: selection.zip_code === '' ? values.zip_code : selection.zip_code,
        region: regionForAddress(selection.state, selection.city, selection.zip_code),
        latitude: selection.latitude,
        longitude: selection.longitude,
    });
};

const updateAddress = (address: string): void =>
    update({ address, latitude: null, longitude: null });

const updateCity = (city: string): void =>
    update({
        city,
        region: regionForAddress(values.state, city, values.zip_code),
        latitude: null,
        longitude: null,
    });

const updateZip = (zip: string): void =>
    update({
        zip_code: zip,
        region: regionForAddress(values.state, values.city, zip),
        latitude: null,
        longitude: null,
    });

const updateInsurance = (checked: boolean): void =>
    update({
        insurance_property: checked,
        ...(checked ? {} : { insurance_carrier: '', claim_number: '' }),
    });

const updateInspectionStatus = (value: string | number | null): void =>
    update({
        inspection_status:
            INSPECTION_STATUSES.find((status) => status.value === value)?.value ?? '',
    });

const sectionTitle = 'text-sm font-semibold text-surface-900 dark:text-surface-0';
</script>

<template>
    <div class="flex flex-col gap-8">
        <section class="grid gap-4 md:grid-cols-2">
            <h2 :class="[sectionTitle, 'md:col-span-2']">Contact</h2>

            <PersonNameField
                label="First name"
                name="first_name"
                :model-value="values.first_name"
                :error="errors.first_name"
                required
                autofocus
                autocomplete="given-name"
                @update:model-value="update({ first_name: $event })"
                @blur="emit('blur', 'first_name')"
            />
            <PersonNameField
                label="Last name"
                name="last_name"
                :model-value="values.last_name"
                :error="errors.last_name"
                required
                autocomplete="family-name"
                @update:model-value="update({ last_name: $event })"
                @blur="emit('blur', 'last_name')"
            />
            <TextField
                v-if="showCompany"
                label="Company"
                name="company_name"
                :model-value="values.company_name"
                :error="errors.company_name"
                :maxlength="255"
                @update:model-value="update({ company_name: $event })"
                @blur="emit('blur', 'company_name')"
            />
            <div :class="showCompany ? undefined : 'md:col-span-2'">
                <TextField
                    label="Email"
                    name="email"
                    type="email"
                    :model-value="values.email"
                    :error="errors.email"
                    hint="Email or phone is required."
                    autocomplete="email"
                    :maxlength="255"
                    @update:model-value="update({ email: $event })"
                    @blur="emit('blur', 'email')"
                />
            </div>
            <div :class="showPreferredLanguage ? undefined : 'md:col-span-2'">
                <PhoneField
                    label="Phone"
                    name="phone"
                    country="US"
                    :model-value="values.phone"
                    :error="errors.phone"
                    @update:model-value="update({ phone: $event })"
                    @blur="emit('blur', 'phone')"
                />
            </div>
            <SelectField
                v-if="showPreferredLanguage"
                label="Preferred language"
                name="preferred_language"
                :options="LANGUAGES"
                :model-value="values.preferred_language"
                :error="errors.preferred_language"
                @update:model-value="update({ preferred_language: $event === 'es' ? 'es' : 'en' })"
                @blur="emit('blur', 'preferred_language')"
            />
        </section>

        <section class="grid gap-4 md:grid-cols-2">
            <h2 :class="[sectionTitle, 'md:col-span-2']">Property</h2>

            <AddressAutocompleteField
                label="Address"
                name="address"
                :api-key="googleMapsApiKey"
                :model-value="values.address"
                :error="errors.address"
                hint="Street address only. Apartment and suite go on line 2."
                @update:model-value="updateAddress"
                @address-select="onAddressSelect"
                @blur="emit('blur', 'address')"
            />
            <TextField
                label="Address line 2"
                name="address_2"
                :model-value="values.address_2"
                :error="errors.address_2"
                :maxlength="255"
                @update:model-value="update({ address_2: $event })"
                @blur="emit('blur', 'address_2')"
            />
            <TextField
                label="City"
                name="city"
                :model-value="values.city"
                :error="errors.city"
                autocomplete="address-level2"
                :maxlength="120"
                @update:model-value="updateCity"
                @blur="emit('blur', 'city')"
            />
            <TextField
                label="Region"
                name="region"
                :model-value="regionLabel(values.region)"
                readonly
                placeholder="Not determined"
                hint="Derived from State and ZIP. Change the address to correct it."
            />
            <div class="grid grid-cols-2 gap-4 md:col-span-2">
                <TextField
                    label="State"
                    name="state"
                    :model-value="values.state"
                    :error="errors.state"
                    readonly
                    autocomplete="address-level1"
                    :maxlength="2"
                    hint="Filled from the selected address."
                    @blur="emit('blur', 'state')"
                />
                <TextField
                    label="ZIP"
                    name="zip_code"
                    :model-value="values.zip_code"
                    :error="errors.zip_code"
                    inputmode="numeric"
                    autocomplete="postal-code"
                    :maxlength="10"
                    @update:model-value="updateZip"
                    @blur="emit('blur', 'zip_code')"
                />
            </div>
        </section>

        <section class="grid gap-4 md:grid-cols-2">
            <h2 :class="[sectionTitle, 'md:col-span-2']">Qualification</h2>

            <div class="flex flex-col gap-3 md:col-span-2">
                <CheckboxField
                    label="Emergency — active water intrusion or unsafe property"
                    name="is_emergency"
                    :model-value="values.is_emergency"
                    :error="errors.is_emergency"
                    @update:model-value="update({ is_emergency: $event })"
                    @blur="emit('blur', 'is_emergency')"
                />
                <CheckboxField
                    label="Customer has insurance"
                    name="insurance_property"
                    :model-value="values.insurance_property"
                    :error="errors.insurance_property"
                    :hint="
                        mode === 'edit'
                            ? 'Turn this on before recording the carrier or claim number.'
                            : undefined
                    "
                    @update:model-value="updateInsurance"
                    @blur="emit('blur', 'insurance_property')"
                />
                <CheckboxField
                    label="Customer intends to file an insurance claim"
                    name="intent_to_claim"
                    :model-value="values.intent_to_claim"
                    :error="errors.intent_to_claim"
                    @update:model-value="update({ intent_to_claim: $event })"
                    @blur="emit('blur', 'intent_to_claim')"
                />
            </div>

            <template v-if="mode === 'edit' && values.insurance_property">
                <TextField
                    label="Insurance carrier"
                    name="insurance_carrier"
                    :model-value="values.insurance_carrier"
                    :error="errors.insurance_carrier"
                    :maxlength="255"
                    @update:model-value="update({ insurance_carrier: $event })"
                    @blur="emit('blur', 'insurance_carrier')"
                />
                <TextField
                    label="Claim number"
                    name="claim_number"
                    :model-value="values.claim_number"
                    :error="errors.claim_number"
                    :maxlength="100"
                    @update:model-value="update({ claim_number: $event })"
                    @blur="emit('blur', 'claim_number')"
                />
            </template>

            <TextareaField
                label="Damage description"
                name="damage_description"
                :model-value="values.damage_description"
                :error="errors.damage_description"
                :rows="3"
                placeholder="What happened, which rooms, when it started…"
                @update:model-value="update({ damage_description: $event })"
                @blur="emit('blur', 'damage_description')"
            />
            <TextareaField
                label="Notes"
                name="notes"
                :model-value="values.notes"
                :error="errors.notes"
                :rows="3"
                placeholder="Internal notes for the office"
                @update:model-value="update({ notes: $event })"
                @blur="emit('blur', 'notes')"
            />
        </section>

        <section v-if="mode === 'edit'" class="grid gap-4 md:grid-cols-2">
            <h2 :class="[sectionTitle, 'md:col-span-2']">Inspection</h2>

            <DatePickerField
                label="Follow-up date"
                name="follow_up_date"
                :min="today"
                :model-value="values.follow_up_date || null"
                :error="errors.follow_up_date"
                @update:model-value="update({ follow_up_date: $event ?? '' })"
                @blur="emit('blur', 'follow_up_date')"
            />
            <DatePickerField
                label="Inspection date"
                name="inspection_date"
                :min="inspectionIsOver ? undefined : today"
                :model-value="values.inspection_date || null"
                :error="errors.inspection_date"
                @update:model-value="update({ inspection_date: $event ?? '' })"
                @blur="emit('blur', 'inspection_date')"
            />
            <TextField
                label="Inspection time"
                name="inspection_time"
                :model-value="values.inspection_time"
                :error="errors.inspection_time"
                hint="24-hour HH:MM"
                inputmode="numeric"
                placeholder="09:00"
                :maxlength="5"
                @update:model-value="update({ inspection_time: $event })"
                @blur="emit('blur', 'inspection_time')"
            />
            <SelectField
                label="Inspection status"
                name="inspection_status"
                placeholder="Not set"
                :options="INSPECTION_STATUSES"
                :model-value="values.inspection_status || null"
                :error="errors.inspection_status"
                @update:model-value="updateInspectionStatus"
                @blur="emit('blur', 'inspection_status')"
            />
            <TextareaField
                label="Additional note"
                name="additional_note"
                :model-value="values.additional_note"
                :error="errors.additional_note"
                :rows="2"
                placeholder="Gate code, pets, access instructions…"
                @update:model-value="update({ additional_note: $event })"
                @blur="emit('blur', 'additional_note')"
            />
        </section>

        <section class="grid gap-4 md:grid-cols-2">
            <h2 :class="[sectionTitle, 'md:col-span-2']">Assignment</h2>

            <SelectField
                label="Owner"
                name="owner_uuid"
                placeholder="Unassigned"
                hint="The person responsible for the next contact."
                :options="ownerOptions"
                :model-value="values.owner_uuid || null"
                :error="errors.owner_uuid"
                @update:model-value="update({ owner_uuid: String($event ?? '') })"
                @blur="emit('blur', 'owner_uuid')"
            />
        </section>
    </div>
</template>
