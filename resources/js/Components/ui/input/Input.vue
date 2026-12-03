<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';

const { class: className = undefined } = defineProps<{ class?: HTMLAttributes['class'] }>();
const model = defineModel<string | number | null>();
</script>

<template>
    <input
        v-model="model"
        data-slot="input"
        :class="
            cn(
                'border-content-border bg-surface-0 text-surface-700 placeholder:text-surface-500 enabled:hover:border-surface-400 disabled:bg-surface-200 disabled:text-surface-500 dark:bg-surface-950 dark:text-surface-0 dark:placeholder:text-surface-400 dark:disabled:bg-surface-700 dark:disabled:text-surface-400 enabled:focus:border-primary aria-invalid:border-aq-danger h-auto w-full min-w-0 appearance-none rounded-md border px-3 py-2 text-sm shadow-(--aq-input-shadow) transition-colors duration-200 outline-none disabled:cursor-not-allowed',
                className,
            )
        "
    />
</template>
