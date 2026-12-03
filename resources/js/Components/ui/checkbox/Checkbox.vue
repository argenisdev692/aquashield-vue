<script setup lang="ts">
/**
 * Local edit: the unchecked dark fill is scoped to `data-unchecked`, so it
 * cannot win over the checked accent in dark mode.
 */
import type { HTMLAttributes } from 'vue';
import { CheckboxIndicator, CheckboxRoot } from 'reka-ui';
import { Check, Minus } from '@lucide/vue';
import { cn } from '@/lib/utils';

const { class: className = undefined } = defineProps<{ class?: HTMLAttributes['class'] }>();
const model = defineModel<boolean | 'indeterminate'>({ default: false });
</script>

<template>
    <CheckboxRoot
        v-model="model"
        data-slot="checkbox"
        :class="
            cn(
                'peer border-surface-300 bg-surface-0 text-surface-700 disabled:bg-surface-200 peer-enabled:peer-hover:border-surface-400 focus-visible:outline-aq-focus aria-invalid:border-destructive aria-invalid:ring-destructive/20 aria-invalid:aria-checked:border-primary dark:data-unchecked:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 data-checked:border-aq-accent data-checked:bg-aq-accent data-checked:text-aq-void data-[state=indeterminate]:border-aq-accent data-[state=indeterminate]:bg-aq-accent data-[state=indeterminate]:text-aq-void relative inline-flex size-5 shrink-0 items-center justify-center rounded-sm border transition-colors duration-200 focus-visible:outline-1 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:ring-3',
                className,
            )
        "
    >
        <CheckboxIndicator
            data-slot="checkbox-indicator"
            class="grid place-content-center text-current transition-none [&>svg]:size-3.5"
        >
            <Minus v-if="model === 'indeterminate'" aria-hidden="true" />
            <Check v-else aria-hidden="true" />
        </CheckboxIndicator>
    </CheckboxRoot>
</template>
