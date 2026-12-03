<script setup lang="ts">
import { computed } from 'vue';
import { cn } from '@/lib/utils';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/Components/ui/select';
import FieldShell from './FieldShell.vue';
import type { SelectOption } from './types';

const {
    label,
    name,
    options,
    error = undefined,
    hint = undefined,
    required = false,
    placeholder = undefined,
    disabled = false,
} = defineProps<{
    label: string;
    name: string;
    options: readonly SelectOption[];
    error?: string;
    hint?: string;
    required?: boolean;
    placeholder?: string;
    disabled?: boolean;
}>();

const model = defineModel<string | number | null>({ required: true });
const emit = defineEmits<{ blur: [] }>();

const selectedLabel = computed(
    () => options.find((option) => String(option.value) === String(model.value))?.label,
);
</script>

<template>
    <FieldShell
        v-slot="{ id, describedBy }"
        :label="label"
        :name="name"
        :error="error"
        :hint="hint"
        :required="required"
    >
        <Select
            :model-value="model ?? undefined"
            :name="name"
            :disabled="disabled"
            :required="required"
            @update:model-value="model = $event as string | number"
        >
            <SelectTrigger
                :id="id"
                :data-field="name"
                :aria-describedby="describedBy"
                :aria-invalid="error ? true : undefined"
                :class="cn('h-10 w-full', error && 'border-aq-danger')"
                @blur="emit('blur')"
            >
                <SelectValue :placeholder="placeholder">
                    {{ selectedLabel ?? placeholder }}
                </SelectValue>
            </SelectTrigger>
            <SelectContent>
                <SelectItem
                    v-for="option in options"
                    :key="option.value"
                    :value="option.value"
                    :disabled="option.disabled"
                >
                    {{ option.label }}
                </SelectItem>
            </SelectContent>
        </Select>
    </FieldShell>
</template>
