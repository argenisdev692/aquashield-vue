<script setup lang="ts" generic="T extends string">
/** Two or three exclusive choices as pills. Native radios, so arrows work. */
import { useId } from 'vue';
import { cn } from '@/lib/utils';

const { label, options } = defineProps<{
    label: string;
    options: ReadonlyArray<{ value: T; label: string }>;
}>();

const model = defineModel<T>({ required: true });
const name = useId();
</script>

<template>
    <fieldset class="flex flex-wrap gap-2">
        <legend class="sr-only">{{ label }}</legend>
        <label
            v-for="option in options"
            :key="option.value"
            :class="
                cn(
                    'has-[:focus-visible]:outline-aq-focus cursor-pointer rounded-full border px-5 py-2 text-sm font-semibold transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 motion-reduce:transition-none',
                    option.value === model
                        ? 'border-aq-action bg-aq-action text-aq-action-ink ring-aq-accent ring-2'
                        : 'border-aq-content-line bg-surface-50 text-surface-700 hover:bg-surface-100 dark:bg-surface-800 dark:text-surface-200 dark:hover:bg-surface-700',
                )
            "
        >
            <input
                type="radio"
                class="sr-only"
                :name="name"
                :value="option.value"
                :checked="option.value === model"
                @change="model = option.value"
            />
            {{ option.label }}
        </label>
    </fieldset>
</template>
