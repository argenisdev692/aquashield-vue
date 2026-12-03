<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';

const { class: className = undefined } = defineProps<{ class?: HTMLAttributes['class'] }>();
const model = defineModel<string | null>();
</script>

<template>
    <textarea
        v-model="model"
        data-slot="textarea"
        :class="
            cn(
                'border-content-border bg-surface-0 placeholder:text-surface-500 focus-visible:border-aq-accent focus-visible:ring-aq-accent/50 disabled:bg-surface-200 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:bg-surface-950 dark:disabled:bg-surface-700 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 flex field-sizing-content min-h-16 w-full rounded-lg border px-2.5 py-2 text-base transition-colors outline-none focus-visible:ring-3 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:ring-3 md:text-sm',
                className,
            )
        "
    />
</template>
