<script setup lang="ts">
/**
 * One line of the form. A component of its own, so that typing in one line does
 * not render the other lines of a long estimate again.
 */
import { ArrowDown, ArrowUp, Trash2 } from '@lucide/vue';
import CheckboxField from '@/Components/Forms/CheckboxField.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import { Button } from '@/Components/ui/button';
import { moneyFromCents } from '../definitions';
import type { EstimateLine } from '../schemas/estimate';
import { lineAmount } from '../schemas/totals';

const { line, index, last, errorFor, disabled } = defineProps<{
    line: EstimateLine;
    index: number;
    /** The last line cannot move further down. */
    last: boolean;
    errorFor: (path: string) => string | undefined;
    disabled: boolean;
}>();
const emit = defineEmits<{
    update: [patch: Partial<EstimateLine>];
    move: [by: -1 | 1];
    remove: [];
}>();

type TextKey = 'section' | 'name' | 'unit' | 'quantity' | 'unit_price' | 'depreciation';

const field = (key: TextKey) => ({
    name: `items.${index}.${key}`,
    modelValue: line[key],
    error: errorFor(`items.${index}.${key}`),
    disabled,
    'onUpdate:modelValue': (value: string) => emit('update', { [key]: value }),
});
</script>

<template>
    <li class="border-aq-content-line rounded-xl border p-3">
        <fieldset class="flex min-w-0 flex-col gap-3">
            <legend class="sr-only">Line {{ index + 1 }}</legend>
            <!-- The error summary names lines by number; the legend says it aloud. -->
            <p aria-hidden="true" class="text-xs font-semibold">Line {{ index + 1 }}</p>
            <div class="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                <TextField v-bind="field('section')" label="Section" maxlength="100" />
                <TextField v-bind="field('name')" label="Item" required maxlength="255" />
            </div>
            <div class="grid grid-cols-2 gap-3 md:grid-cols-4">
                <TextField
                    v-bind="field('quantity')"
                    label="Quantity"
                    required
                    inputmode="decimal"
                />
                <TextField v-bind="field('unit')" label="Unit" required maxlength="20" />
                <TextField
                    v-bind="field('unit_price')"
                    label="Unit price"
                    required
                    inputmode="decimal"
                />
                <TextField
                    v-bind="field('depreciation')"
                    label="Depreciation"
                    inputmode="decimal"
                />
            </div>
            <TextareaField
                :name="`items.${index}.description`"
                label="Description"
                :rows="2"
                maxlength="2000"
                :model-value="line.description"
                :error="errorFor(`items.${index}.description`)"
                :disabled="disabled"
                @update:model-value="emit('update', { description: $event })"
            />
            <div class="flex flex-wrap items-center justify-between gap-3">
                <CheckboxField
                    :name="`items.${index}.taxable`"
                    label="Taxable"
                    :model-value="line.taxable"
                    :disabled="disabled"
                    @update:model-value="emit('update', { taxable: $event })"
                />
                <div class="flex items-center gap-1">
                    <span class="me-2 text-sm font-semibold tabular-nums">
                        <span class="sr-only">Line amount </span>
                        {{ moneyFromCents(lineAmount(line)) }}
                    </span>
                    <Button
                        :name="`items.${index}.move-up`"
                        variant="ghost"
                        size="icon"
                        :aria-label="`Move line ${index + 1} up`"
                        :disabled="disabled || index === 0"
                        @click="emit('move', -1)"
                    >
                        <ArrowUp aria-hidden="true" />
                    </Button>
                    <Button
                        :name="`items.${index}.move-down`"
                        variant="ghost"
                        size="icon"
                        :aria-label="`Move line ${index + 1} down`"
                        :disabled="disabled || last"
                        @click="emit('move', 1)"
                    >
                        <ArrowDown aria-hidden="true" />
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon"
                        :aria-label="`Remove line ${index + 1}`"
                        :disabled="disabled"
                        @click="emit('remove')"
                    >
                        <Trash2 class="text-aq-danger-strong" aria-hidden="true" />
                    </Button>
                </div>
            </div>
        </fieldset>
    </li>
</template>
