<script setup lang="ts">
/** Boolean toggle with the label beside the control. */
import { computed, useId } from 'vue';
import { Switch } from '@/Components/ui/switch';
import { cn } from '@/lib/utils';
import FieldMessages from './FieldMessages.vue';

const {
    label,
    name,
    error = undefined,
    hint = undefined,
    description = undefined,
    required = false,
    disabled = false,
} = defineProps<{
    label: string;
    name: string;
    error?: string;
    hint?: string;
    description?: string;
    required?: boolean;
    disabled?: boolean;
}>();

const model = defineModel<boolean>({ required: true });
const emit = defineEmits<{ blur: [] }>();

const id = `switch-${name.replace(/[^a-zA-Z0-9_-]/g, '-')}-${useId()}`;
const describedBy = computed(
    () =>
        [description && `${id}-description`, hint && !error && `${id}-hint`, error && `${id}-error`]
            .filter(Boolean)
            .join(' ') || undefined,
);
</script>

<template>
    <div class="flex flex-col gap-1">
        <div class="flex items-center gap-2.5">
            <Switch
                :id="id"
                v-model="model"
                :name="name"
                :disabled="disabled"
                :required="required"
                :aria-invalid="error ? true : undefined"
                :aria-describedby="describedBy"
                @blur="emit('blur')"
            />

            <div class="flex flex-col gap-0.5">
                <label
                    :for="id"
                    :class="
                        cn(
                            'text-surface-700 dark:text-surface-200 text-sm',
                            disabled && 'cursor-not-allowed opacity-60',
                        )
                    "
                >
                    {{ label }}
                    <template v-if="required">
                        <span class="text-aq-danger-strong" aria-hidden="true">*</span>
                        <span class="sr-only">(required)</span>
                    </template>
                </label>
                <p
                    v-if="description"
                    :id="`${id}-description`"
                    class="text-surface-600 dark:text-surface-300 text-xs"
                >
                    {{ description }}
                </p>
            </div>
        </div>

        <FieldMessages :id="id" :hint="hint" :error="error" />
    </div>
</template>
