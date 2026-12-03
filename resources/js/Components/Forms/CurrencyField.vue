<script setup lang="ts">
/**
 * Money input. The model is integer minor units by default (`1999` = $19.99),
 * because floats lose money; pass `:minor-units="false"` only for a decimal
 * column. `min` and `max` are in the model unit and apply on blur.
 */
import { computed, shallowRef } from 'vue';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/Components/ui/input-group';
import { currencyInfo, formatAmount, parseAmount } from '@/lib/currency';
import { cn } from '@/lib/utils';
import FieldShell from './FieldShell.vue';

const {
    label,
    name,
    error = undefined,
    hint = undefined,
    required = false,
    disabled = false,
    placeholder = '0.00',
    currency = 'USD',
    locale = 'en-US',
    minorUnits = true,
    min = undefined,
    max = undefined,
    allowNegative = false,
} = defineProps<{
    label: string;
    name: string;
    error?: string;
    hint?: string;
    required?: boolean;
    disabled?: boolean;
    placeholder?: string;
    currency?: string;
    locale?: string;
    minorUnits?: boolean;
    min?: number;
    max?: number;
    allowNegative?: boolean;
}>();

const model = defineModel<number | null>({ required: true });
const emit = defineEmits<{ blur: [] }>();

const info = computed(() => currencyInfo(locale, currency));
const factor = computed(() => (minorUnits ? 10 ** info.value.fractionDigits : 1));
const major = computed(() => (model.value === null ? null : model.value / factor.value));

/* Only the focused input shows the draft; formatting mid-keystroke moves the caret. */
const draft = shallowRef<string | null>(null);

const shown = computed(() => {
    if (draft.value !== null) {
        return draft.value;
    }

    return major.value === null ? '' : formatAmount(major.value, locale, info.value.fractionDigits);
});

const toModel = (raw: string): number | null => {
    const parsed = parseAmount(raw, info.value.decimalSeparator, allowNegative);

    if (parsed === null) {
        return null;
    }

    return minorUnits ? Math.round(parsed * factor.value) : parsed;
};

const onFocus = (): void => {
    draft.value = major.value === null ? '' : String(major.value);
};

/* Every parseable keystroke is pushed, so Enter submits the current draft. */
const onInput = (raw: string): void => {
    draft.value = raw;
    model.value = toModel(raw);
};

const onBlur = (): void => {
    let next = draft.value === null ? model.value : toModel(draft.value);

    if (next !== null && min !== undefined) {
        next = Math.max(next, min);
    }

    if (next !== null && max !== undefined) {
        next = Math.min(next, max);
    }

    model.value = next;
    draft.value = null;
    emit('blur');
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
        <InputGroup :class="cn('h-auto', error && 'border-aq-danger', disabled && 'opacity-60')">
            <InputGroupAddon>{{ info.symbol }}</InputGroupAddon>
            <InputGroupInput
                :id="id"
                :name="name"
                type="text"
                inputmode="decimal"
                autocomplete="off"
                class="text-right tabular-nums"
                :placeholder="placeholder"
                :disabled="disabled"
                :aria-invalid="invalid || undefined"
                :aria-required="required || undefined"
                :aria-describedby="describedBy"
                :model-value="shown"
                @update:model-value="onInput(String($event ?? ''))"
                @focus="onFocus"
                @blur="onBlur"
            />
        </InputGroup>
    </FieldShell>
</template>
