<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { RadioGroupIndicator, RadioGroupItem } from 'reka-ui';
import { cn } from '@/lib/utils';

const {
    value,
    disabled = false,
    class: className = undefined,
} = defineProps<{ value: string | number; disabled?: boolean; class?: HTMLAttributes['class'] }>();
</script>

<template>
    <RadioGroupItem
        data-slot="radio-group-item"
        :value="value"
        :disabled="disabled"
        :class="
            cn(
                'group/radio-group-item peer border-surface-300 focus-visible:border-aq-accent focus-visible:ring-aq-accent/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 aria-invalid:aria-checked:border-aq-accent dark:bg-surface-950/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 data-checked:border-aq-accent data-checked:bg-aq-accent data-checked:text-aq-void dark:data-checked:bg-aq-accent relative flex aspect-square size-4 shrink-0 rounded-full border outline-none after:absolute after:-inset-x-3 after:-inset-y-2 focus-visible:ring-3 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:ring-3',
                className,
            )
        "
    >
        <RadioGroupIndicator
            data-slot="radio-group-indicator"
            class="flex size-4 items-center justify-center"
        >
            <span
                class="bg-aq-void absolute top-1/2 left-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full"
            />
        </RadioGroupIndicator>
    </RadioGroupItem>
</template>
