<script setup lang="ts">
import { computed, useId } from 'vue';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/Components/ui/select';

const {
    name,
    label,
    options,
    placeholder = 'All',
    disabled = false,
} = defineProps<{
    name: string;
    label: string;
    options: readonly { value: string; label: string }[];
    placeholder?: string;
    disabled?: boolean;
}>();

// Reka UI rejects an empty-string item value, so "all" needs a sentinel.
const ALL_VALUE = '__all__';

const model = defineModel<string>({ required: true });
const id = `filter-${name}-${useId()}`;

const currentLabel = computed(() =>
    model.value === ''
        ? placeholder
        : (options.find((option) => option.value === model.value)?.label ?? model.value),
);
</script>

<template>
    <div class="flex flex-col gap-1.5">
        <span :id="id" class="text-surface-700 dark:text-surface-200 text-sm font-medium">
            {{ label }}
        </span>
        <Select
            :model-value="model === '' ? ALL_VALUE : model"
            :disabled="disabled"
            @update:model-value="model = $event === ALL_VALUE ? '' : String($event)"
        >
            <SelectTrigger class="h-9 w-full" :aria-labelledby="id">
                <SelectValue :placeholder="placeholder">{{ currentLabel }}</SelectValue>
            </SelectTrigger>
            <SelectContent>
                <SelectItem :value="ALL_VALUE">{{ placeholder }}</SelectItem>
                <SelectItem v-for="option in options" :key="option.value" :value="option.value">
                    {{ option.label }}
                </SelectItem>
            </SelectContent>
        </Select>
    </div>
</template>
