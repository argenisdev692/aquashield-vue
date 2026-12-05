<script setup lang="ts">
/**
 * International telephone input backed by libphonenumber-js.
 *
 * The visible value is formatted as the user types; the model is E.164 once
 * valid and an international draft while it is not, so the picker, formatter
 * and Zod rule always agree on the country. Typing a number with its own
 * `+351` prefix moves the picker; picking a country re-reads the stored number
 * as a national number for it.
 */
import { computed, nextTick, shallowRef } from 'vue';
import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js';
import {
    DEFAULT_PHONE_COUNTRY,
    countryFromPhone,
    detectPhoneCountry,
    formatPhoneDisplay,
    nextPhoneDraft,
    phoneExample,
    toPhoneDraft,
} from '@/lib/phone';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/Components/ui/input-group';
import CountryPicker from './CountryPicker.vue';
import FieldShell from './FieldShell.vue';

const {
    label,
    name,
    error = undefined,
    hint = undefined,
    required = false,
    placeholder = undefined,
    disabled = false,
    country: initialCountry = DEFAULT_PHONE_COUNTRY,
    describedBy: extraDescribedBy = undefined,
} = defineProps<{
    label: string;
    name: string;
    error?: string;
    hint?: string;
    required?: boolean;
    /** Defaults to the example number of the selected country. */
    placeholder?: string;
    disabled?: boolean;
    /** Initial country when the value is empty; `US` is the product default. */
    country?: CountryCode;
    /** Extra id for `aria-describedby`: a second live message beside the field. */
    describedBy?: string;
}>();

const model = defineModel<string>({ required: true });
const emit = defineEmits<{ blur: []; countryChange: [country: CountryCode] }>();

// A stored `+351` number belongs to Portugal whatever the default says.
const country = shallowRef<CountryCode>(countryFromPhone(model.value, initialCountry));
const display = computed(() => formatPhoneDisplay(model.value, country.value));

const setCountry = (next: CountryCode): void => {
    country.value = next;
    emit('countryChange', next);
};

const onInput = (event: Event): void => {
    const input = event.target as HTMLInputElement;
    const raw = input.value;
    const trimmed = raw.trim();
    // `00` is the international access prefix in most of the world.
    const international = trimmed.startsWith('00')
        ? `+${trimmed.slice(2)}`
        : trimmed.startsWith('+')
          ? trimmed
          : null;
    const detected = international === null ? null : detectPhoneCountry(international);
    const previousDisplay = display.value;

    if (detected !== null && detected !== country.value) {
        setCountry(detected);
    }

    // A backspace can land on a separator; `nextPhoneDraft` decides whether a
    // separator or a digit was removed.
    const draft = nextPhoneDraft(previousDisplay, raw);
    const normalized = draft.startsWith('00') ? `+${draft.slice(2)}` : draft;
    model.value = toPhoneDraft(normalized, country.value);

    // A rejected character leaves the model unchanged, so resync the DOM.
    void nextTick(() => {
        input.value = display.value;
    });
};

const pickCountry = (next: CountryCode): void => {
    setCountry(next);

    if (model.value.trim() === '') {
        return;
    }

    const national = parsePhoneNumberFromString(model.value)?.nationalNumber;
    model.value = toPhoneDraft(national ?? model.value, next);
};
</script>

<template>
    <FieldShell
        v-slot="{ id, describedBy, invalid }"
        :label="label"
        :name="name"
        :error="error"
        :hint="hint"
        :required="required"
    >
        <InputGroup class="h-auto">
            <InputGroupAddon class="border-surface-200/80 dark:border-surface-700 border-r pr-0.5">
                <CountryPicker
                    :model-value="country"
                    :disabled="disabled"
                    @update:model-value="pickCountry"
                />
            </InputGroupAddon>
            <InputGroupInput
                :id="id"
                :model-value="display"
                :name="name"
                type="tel"
                :placeholder="placeholder ?? phoneExample(country)"
                :disabled="disabled"
                inputmode="tel"
                autocomplete="tel"
                spellcheck="false"
                maxlength="24"
                :aria-invalid="invalid || undefined"
                :aria-required="required || undefined"
                :aria-describedby="
                    [describedBy, extraDescribedBy].filter(Boolean).join(' ') || undefined
                "
                @input="onInput"
                @blur="emit('blur')"
            />
        </InputGroup>
    </FieldShell>
</template>
