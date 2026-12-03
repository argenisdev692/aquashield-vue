<script setup lang="ts">
/** Binary checkbox with the label beside the box. */
import { computed, useId } from 'vue';
import { Checkbox } from '@/Components/ui/checkbox';
import FieldMessages from './FieldMessages.vue';

const {
    label,
    name,
    error = undefined,
    hint = undefined,
    required = false,
    disabled = false,
} = defineProps<{
    label: string;
    name: string;
    error?: string;
    hint?: string;
    required?: boolean;
    disabled?: boolean;
}>();

const model = defineModel<boolean>({ required: true });
const emit = defineEmits<{ blur: [] }>();

const id = `checkbox-${name.replace(/[^a-zA-Z0-9_-]/g, '-')}-${useId()}`;
const describedBy = computed(() => {
    if (error) {
        return `${id}-error`;
    }

    return hint ? `${id}-hint` : undefined;
});
</script>

<template>
    <div class="flex flex-col gap-1">
        <div class="flex items-start gap-2">
            <Checkbox
                :id="id"
                :model-value="model"
                :name="name"
                :disabled="disabled"
                :required="required"
                :aria-invalid="error ? true : undefined"
                :aria-describedby="describedBy"
                @update:model-value="model = $event === true"
                @blur="emit('blur')"
            />
            <label :for="id" class="text-surface-700 dark:text-surface-200 text-sm">
                {{ label }}
                <template v-if="required">
                    <span class="text-destructive" aria-hidden="true">*</span>
                    <span class="sr-only">(required)</span>
                </template>
            </label>
        </div>

        <FieldMessages :id="id" :hint="hint" :error="error" />
    </div>
</template>
