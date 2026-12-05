<script setup lang="ts">
/**
 * An optional `#RRGGBB` value. The text input is the field itself (label, error,
 * keyboard, screen reader); the picker and the swatches only write into it.
 */
import { computed } from 'vue';
import { Check } from '@lucide/vue';
import TextField from '@/Components/Forms/TextField.vue';
import { Button } from '@/Components/ui/button';
import { cn } from '@/lib/utils';
import { EMPTY_PICKER_COLOR, formatHexInput, HEX_COLOR, readableInk } from '../color';
import type { CatalogOption } from '../definitions';
import ColorBadge from './ColorBadge.vue';

const {
    label,
    name,
    presets,
    preview,
    error = undefined,
    hint = undefined,
    disabled = false,
} = defineProps<{
    label: string;
    name: string;
    presets: readonly CatalogOption[];
    /** The text shown on the chosen colour. */
    preview: string;
    error?: string;
    hint?: string;
    disabled?: boolean;
}>();

const model = defineModel<string>({ required: true });
const emit = defineEmits<{ blur: [] }>();

const valid = computed(() => HEX_COLOR.test(model.value));
const selected = computed(() => model.value.toUpperCase());

const pick = (event: Event): void => {
    model.value = (event.target as HTMLInputElement).value.toUpperCase();
};

const CONTROL_FOCUS =
    'transition-shadow duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aq-focus motion-reduce:transition-none';
const INK = { light: 'text-aq-swatch-light', dark: 'text-aq-swatch-dark' } as const;
</script>

<template>
    <div class="flex flex-col gap-3">
        <TextField
            :label="label"
            :name="name"
            :error="error"
            :hint="hint"
            :disabled="disabled"
            autocomplete="off"
            :model-value="model"
            @update:model-value="model = formatHexInput($event)"
            @blur="emit('blur')"
        />

        <div role="group" :aria-label="`${label} choices`" class="flex flex-wrap gap-2">
            <input
                type="color"
                aria-label="Pick a custom color"
                :value="valid ? model.toLowerCase() : EMPTY_PICKER_COLOR"
                :disabled="disabled"
                :class="
                    cn(
                        'border-surface-300 dark:border-surface-600 h-8 w-11 cursor-pointer rounded-md border bg-transparent p-0.5',
                        CONTROL_FOCUS,
                    )
                "
                @input="pick"
            />

            <button
                v-for="preset in presets"
                :key="preset.value"
                type="button"
                :aria-label="preset.label"
                :aria-pressed="selected === preset.value"
                :title="preset.label"
                :disabled="disabled"
                :class="
                    cn(
                        'border-surface-300 dark:border-surface-600 grid size-8 cursor-pointer place-items-center rounded-md border forced-color-adjust-none',
                        INK[readableInk(preset.value)],
                        CONTROL_FOCUS,
                    )
                "
                :style="{ backgroundColor: preset.value }"
                @click="model = preset.value"
            >
                <!-- A tick, so the choice is not shown by colour alone. -->
                <Check v-if="selected === preset.value" class="size-4" aria-hidden="true" />
            </button>

            <Button
                type="button"
                variant="outline"
                class="h-8"
                :disabled="disabled || model === ''"
                @click="model = ''"
            >
                No color
            </Button>
        </div>

        <p class="text-surface-600 dark:text-surface-300 flex min-w-0 items-center gap-2 text-sm">
            Preview
            <ColorBadge v-if="valid" :color="model" :label="preview" />
            <span v-else>No color</span>
        </p>
    </div>
</template>
