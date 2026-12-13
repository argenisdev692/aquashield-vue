<script setup lang="ts">
/**
 * The US address block. Picking a Google suggestion fills the derived fields and
 * locks them, so a stray keystroke cannot de-sync them from the verified place;
 * each has a pencil button for a deliberate override. Address line 2 is manual.
 */
import { computed, shallowRef } from 'vue';
import { CircleCheck, Lock, MapPin, Pencil } from '@lucide/vue';
import AddressAutocompleteField from '@/Components/Forms/AddressAutocompleteField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import { Button } from '@/Components/ui/button';
import { Tag } from '@/Components/ui/tag';
import { createUnitTracker } from '@/lib/address-unit';
import type { FormErrorMap } from '@/lib/forms';
import type { AddressSelection } from '@/lib/google-maps';
import type { AddressField, ProfileAddressForm } from '@/Modules/Users/schemas/profileSettings';

const { values, errors, apiKey } = defineProps<{
    values: ProfileAddressForm;
    errors: FormErrorMap;
    apiKey: string;
}>();

const emit = defineEmits<{
    change: [patch: Partial<ProfileAddressForm>];
    blur: [field: keyof ProfileAddressForm];
}>();

const DERIVED: readonly { field: AddressField; label: string; autocomplete: string }[] = [
    { field: 'city', label: 'City', autocomplete: 'address-level2' },
    { field: 'state', label: 'State', autocomplete: 'address-level1' },
    { field: 'zip_code', label: 'ZIP code', autocomplete: 'postal-code' },
    { field: 'country', label: 'Country', autocomplete: 'country-name' },
];

const unlocked = shallowRef<ReadonlySet<AddressField>>(new Set());
const lastUnlocked = shallowRef<AddressField | null>(null);
const autofilled = shallowRef(false);

const hasCoordinates = computed(() => values.latitude !== null && values.longitude !== null);

// Only a Google-verified address locks: a typed street keeps them editable.
const isLocked = (field: AddressField): boolean =>
    hasCoordinates.value &&
    values.address.trim() !== '' &&
    values[field].trim() !== '' &&
    !unlocked.value.has(field);

const unlock = (field: AddressField): void => {
    lastUnlocked.value = field;
    unlocked.value = new Set(unlocked.value).add(field);
};

const lock = (field: AddressField): void => {
    const next = new Set(unlocked.value);
    next.delete(field);
    unlocked.value = next;

    if (lastUnlocked.value === field) {
        lastUnlocked.value = null;
    }
};

const lockAll = (): void => {
    unlocked.value = new Set();
    lastUnlocked.value = null;
};

// A manually edited street line no longer matches the stored point.
const onStreet = (address: string): void => {
    emit('change', { address, latitude: null, longitude: null });
    autofilled.value = false;
};

const picksAnotherPlace = createUnitTracker(values.address, values.zip_code);

const onSelect = (selection: AddressSelection): void => {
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
    lockAll();
    autofilled.value = true;
};
</script>

<template>
    <div class="flex flex-col gap-5">
        <div class="flex flex-wrap items-center gap-2">
            <Tag :variant="hasCoordinates ? 'success' : 'outline'">
                <MapPin class="mr-1 size-3" aria-hidden="true" />
                {{ hasCoordinates ? 'Google verified' : 'Manual entry' }}
            </Tag>
            <p class="text-surface-600 dark:text-surface-300 text-xs">
                Autocomplete covers US addresses only.
            </p>
        </div>

        <p
            v-if="apiKey.trim() === ''"
            class="border-aq-warning/40 bg-aq-warning/10 text-surface-800 dark:text-surface-100 rounded-lg border px-3 py-2 text-sm"
        >
            Add <code class="font-mono text-xs">GOOGLE_MAPS_API_KEY</code> to enable autocomplete.
            You can still enter the address manually.
        </p>

        <AddressAutocompleteField
            label="Street address"
            name="address"
            placeholder="123 Main St"
            hint="Start typing, then choose a suggestion. The city, state, ZIP and country fill automatically."
            :api-key="apiKey"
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
            placeholder="Apt 4B"
            autocomplete="address-line2"
            hint="Apartment, suite, unit or building. Cleared when you choose another address."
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
                    :autofocus="lastUnlocked === item.field"
                    :model-value="values[item.field]"
                    :error="errors[item.field]"
                    @update:model-value="emit('change', { [item.field]: $event })"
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
                    v-else-if="unlocked.has(item.field)"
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
            Coordinates: {{ values.latitude?.toFixed(5) }}, {{ values.longitude?.toFixed(5) }}
        </p>

        <div v-if="unlocked.size > 0">
            <Button variant="ghost" size="sm" @click="lockAll">
                <Lock class="size-3" aria-hidden="true" />
                Lock all address fields
            </Button>
        </div>
    </div>
</template>
