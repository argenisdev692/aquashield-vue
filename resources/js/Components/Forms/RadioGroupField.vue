<script setup lang="ts">
/**
 * A real `<fieldset>` + `<legend>`: a radio group is one control, not N labels.
 */
import { computed, useId } from 'vue';
import { cn } from '@/lib/utils';
import { RadioGroup, RadioGroupItem } from '@/Components/ui/radio-group';
import FieldMessages from './FieldMessages.vue';
import type { RadioGroupOption } from './types';

const {
    label,
    name,
    options,
    error = undefined,
    hint = undefined,
    required = false,
    disabled = false,
    orientation = 'vertical',
} = defineProps<{
    label: string;
    name: string;
    options: readonly RadioGroupOption[];
    error?: string;
    hint?: string;
    required?: boolean;
    disabled?: boolean;
    orientation?: 'vertical' | 'horizontal';
}>();

const model = defineModel<string | number | null>({ required: true });
const emit = defineEmits<{ blur: [] }>();

const baseId = `${name.replace(/[^a-zA-Z0-9_-]/g, '-')}-${useId()}`;
const describedBy = computed(() => {
    if (error) {
        return `${baseId}-error`;
    }

    return hint ? `${baseId}-hint` : undefined;
});

const optionId = (option: RadioGroupOption): string =>
    `${baseId}-${String(option.value).replace(/[^a-zA-Z0-9_-]/g, '-')}`;

const onFocusOut = (event: FocusEvent): void => {
    const group = event.currentTarget as HTMLElement;

    if (!group.contains(event.relatedTarget as Node | null)) {
        emit('blur');
    }
};
</script>

<template>
    <fieldset
        :aria-describedby="describedBy"
        :aria-invalid="error ? true : undefined"
        :disabled="disabled"
        class="flex min-w-0 flex-col gap-1.5 border-0 p-0"
        @focusout="onFocusOut"
    >
        <legend class="text-surface-800 dark:text-surface-100 text-sm font-medium">
            {{ label }}
            <template v-if="required">
                <span class="text-aq-danger-strong" aria-hidden="true">*</span>
                <span class="sr-only">(required)</span>
            </template>
        </legend>

        <RadioGroup
            :model-value="model ?? undefined"
            :name="name"
            :disabled="disabled"
            :required="required"
            :class="cn('mt-1 gap-2', orientation === 'horizontal' && 'flex flex-wrap gap-x-4')"
            @update:model-value="model = $event ?? null"
        >
            <label
                v-for="option in options"
                :key="option.value"
                :for="optionId(option)"
                :class="
                    cn(
                        'text-surface-700 dark:text-surface-200 flex items-start gap-2 text-sm',
                        option.disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
                    )
                "
            >
                <RadioGroupItem
                    :id="optionId(option)"
                    :value="option.value"
                    :disabled="option.disabled"
                    :aria-describedby="
                        option.description ? `${optionId(option)}-description` : undefined
                    "
                    class="mt-0.5"
                />
                <span class="flex flex-col gap-0.5">
                    <span>{{ option.label }}</span>
                    <span
                        v-if="option.description"
                        :id="`${optionId(option)}-description`"
                        class="text-surface-600 dark:text-surface-300 text-xs"
                    >
                        {{ option.description }}
                    </span>
                </span>
            </label>
        </RadioGroup>

        <FieldMessages :id="baseId" :hint="hint" :error="error" />
    </fieldset>
</template>
