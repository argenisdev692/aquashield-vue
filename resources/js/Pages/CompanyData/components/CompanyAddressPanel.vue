<script setup lang="ts">
/**
 * The company's US address. Picking a Google suggestion fills and locks the
 * derived fields; each has a pencil for a deliberate override. A derived field
 * with a stored value starts locked. Address line 2 is always typed by hand.
 */
import { computed, shallowRef } from 'vue';
import { CircleCheck, Lock, MapPin, Pencil } from '@lucide/vue';
import AddressAutocompleteField from '@/Components/Forms/AddressAutocompleteField.vue';
import FormSection from '@/Components/Forms/FormSection.vue';
import TextField from '@/Components/Forms/TextField.vue';
import { Button } from '@/Components/ui/button';
import { Tag } from '@/Components/ui/tag';
import { createUnitTracker } from '@/lib/address-unit';
import type { FormErrorMap } from '@/lib/forms';
import type { AddressSelection } from '@/lib/google-maps';
import type { CompanyProfileForm } from '@/Modules/CompanyData/schemas/companyProfile';

type AddressField = 'city' | 'state' | 'zip_code' | 'country';

const { values, errors, apiKey, canUpdate } = defineProps<{
    values: CompanyProfileForm;
    errors: FormErrorMap;
    apiKey: string;
    canUpdate: boolean;
}>();

const emit = defineEmits<{
    change: [patch: Partial<CompanyProfileForm>];
    blur: [field: keyof CompanyProfileForm];
}>();

const DERIVED: readonly { field: AddressField; label: string; autocomplete: string }[] = [
    { field: 'city', label: 'City', autocomplete: 'address-level2' },
    { field: 'state', label: 'State', autocomplete: 'address-level1' },
    { field: 'zip_code', label: 'ZIP code', autocomplete: 'postal-code' },
    { field: 'country', label: 'Country', autocomplete: 'country-name' },
];

const filledFields = (source: Record<AddressField, string>): Set<AddressField> =>
    new Set(DERIVED.filter(({ field }) => source[field].trim() !== '').map(({ field }) => field));

const locked = shallowRef<ReadonlySet<AddressField>>(
    values.address.trim() === '' ? new Set() : filledFields(values),
);
const lastUnlocked = shallowRef<AddressField | null>(null);
const override = shallowRef(false);
const autofilled = shallowRef(false);

const hasCoordinates = computed(
    () => values.latitude.trim() !== '' && values.longitude.trim() !== '',
);

const isLocked = (field: AddressField): boolean => canUpdate && locked.value.has(field);

const overrideActive = computed(
    () =>
        canUpdate &&
        override.value &&
        DERIVED.some(({ field }) => !locked.value.has(field) && values[field].trim() !== ''),
);

const unlock = (field: AddressField): void => {
    lastUnlocked.value = field;
    override.value = true;
    const next = new Set(locked.value);
    next.delete(field);
    locked.value = next;
};

const lock = (field: AddressField): void => {
    if (lastUnlocked.value === field) {
        lastUnlocked.value = null;
    }

    locked.value = new Set(locked.value).add(field);
};

const lockAll = (): void => {
    locked.value = filledFields(values);
    lastUnlocked.value = null;
    override.value = false;
};

// A manually edited street line no longer matches the stored point.
const onStreet = (address: string): void => {
    emit('change', { address, latitude: '', longitude: '' });
    autofilled.value = false;
};

const coordinate = (value: number | null): string => (value === null ? '' : String(value));

const picksAnotherPlace = createUnitTracker(values.address, values.zip_code);

const onSelect = (selection: AddressSelection): void => {
    const derived: Record<AddressField, string> = {
        city: selection.city,
        state: selection.state,
        zip_code: selection.zip_code,
        country: selection.country === '' ? 'United States' : selection.country,
    };

    emit('change', {
        address: selection.address,
        ...(picksAnotherPlace(selection) ? { address_2: '' } : {}),
        ...derived,
        country_code: 'US',
        latitude: coordinate(selection.latitude),
        longitude: coordinate(selection.longitude),
    });
    locked.value = filledFields(derived);
    lastUnlocked.value = null;
    override.value = false;
    autofilled.value = true;
};

const onDerived = (field: AddressField, value: string): void => {
    emit('change', {
        [field]: value,
        latitude: '',
        longitude: '',
        ...(field === 'country' ? { country_code: '' } : {}),
    });
    autofilled.value = false;
};
</script>

<template>
    <FormSection
        title="Company address"
        description="The address used on invoices, contracts and service documents."
        :columns="1"
    >
        <template #icon><MapPin class="size-4" /></template>

        <div class="flex flex-wrap items-center gap-2">
            <Tag :variant="hasCoordinates ? 'success' : 'outline'">
                <MapPin class="mr-1 size-3" aria-hidden="true" />
                {{ hasCoordinates ? 'Google verified' : 'Manual entry' }}
            </Tag>
            <p class="text-surface-600 dark:text-surface-300 text-xs">
                Autocomplete covers US addresses only. City, state, ZIP and country fill from the
                suggestion and stay read-only.
            </p>
        </div>

        <div
            v-if="canUpdate && apiKey.trim() === ''"
            role="alert"
            class="border-aq-warning/40 bg-aq-warning/10 text-surface-800 dark:text-surface-100 rounded-lg border px-3 py-2 text-sm"
        >
            Add <code class="font-mono text-xs">GOOGLE_MAPS_API_KEY</code> to enable autocomplete.
            You can still enter the address manually.
        </div>

        <AddressAutocompleteField
            label="Street address"
            name="address"
            hint="Start typing, then choose a suggestion. Address line 2 stays manual."
            placeholder="123 Main St"
            :api-key="apiKey"
            :disabled="!canUpdate"
            :model-value="values.address"
            :error="errors.address"
            @update:model-value="onStreet"
            @address-select="onSelect"
            @blur="emit('blur', 'address')"
        />

        <div role="status">
            <p
                v-if="autofilled"
                class="border-aq-success/30 bg-aq-success/10 text-surface-800 dark:text-surface-100 flex items-start gap-2 rounded-lg border px-3 py-2 text-sm"
            >
                <CircleCheck class="text-aq-success mt-0.5 size-4 shrink-0" aria-hidden="true" />
                Address details filled from Google. Apartment or suite stays manual in address line
                2.
            </p>
        </div>

        <TextField
            label="Address line 2"
            name="address_2"
            hint="Apartment, suite, unit or building. Cleared when you choose another address."
            autocomplete="address-line2"
            placeholder="Apt 4B"
            :disabled="!canUpdate"
            :model-value="values.address_2"
            :error="errors.address_2"
            @update:model-value="emit('change', { address_2: $event })"
            @blur="emit('blur', 'address_2')"
        />

        <div class="grid items-start gap-4 sm:grid-cols-2">
            <div v-for="item in DERIVED" :key="item.field" class="flex flex-col gap-1.5">
                <!-- The key remounts the input, so an unlock can focus it. -->
                <TextField
                    :key="isLocked(item.field) ? 'locked' : 'open'"
                    :label="item.label"
                    :name="item.field"
                    :autocomplete="item.autocomplete"
                    :readonly="isLocked(item.field) || undefined"
                    :disabled="!canUpdate"
                    :autofocus="lastUnlocked === item.field"
                    :model-value="values[item.field]"
                    :error="errors[item.field]"
                    @update:model-value="onDerived(item.field, $event)"
                    @blur="emit('blur', item.field)"
                />
                <Button
                    v-if="isLocked(item.field)"
                    variant="outline"
                    size="sm"
                    class="self-start"
                    :aria-label="`Edit ${item.label.toLowerCase()}`"
                    @click="unlock(item.field)"
                >
                    <Pencil class="size-3.5" aria-hidden="true" />
                    Edit
                </Button>
                <Button
                    v-else-if="canUpdate && values[item.field].trim() !== ''"
                    variant="ghost"
                    size="sm"
                    class="self-start"
                    :aria-label="`Lock ${item.label.toLowerCase()}`"
                    @click="lock(item.field)"
                >
                    <Lock class="size-3" aria-hidden="true" />
                    Lock field
                </Button>
            </div>
        </div>

        <p v-if="hasCoordinates" class="text-surface-500 dark:text-surface-300 text-xs">
            Coordinates: {{ values.latitude }}, {{ values.longitude }}
        </p>

        <div v-if="overrideActive" class="flex flex-wrap items-center gap-2">
            <Tag variant="warning">Super admin override</Tag>
            <Button variant="ghost" size="sm" @click="lockAll">
                <Lock class="size-3" aria-hidden="true" />
                Lock all address fields
            </Button>
        </div>
    </FormSection>
</template>
