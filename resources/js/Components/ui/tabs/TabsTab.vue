<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { TabsTrigger } from 'reka-ui';
import { cn } from '@/lib/utils';

const {
    value,
    disabled = false,
    class: className = undefined,
} = defineProps<{ value: string; disabled?: boolean; class?: HTMLAttributes['class'] }>();
</script>

<template>
    <!-- The 2px underline overlaps the strip hairline so it reads at 1x. -->
    <TabsTrigger
        data-slot="tabs-tab"
        :value="value"
        :disabled="disabled"
        :class="
            cn(
                'text-surface-500 hover:text-surface-700 focus-visible:outline-aq-focus aria-selected:border-aq-accent-text aria-selected:text-aq-accent-text dark:text-surface-300 dark:hover:text-surface-200 dark:aria-selected:text-aq-accent-text -mb-px inline-flex shrink-0 cursor-pointer items-center gap-2 border-b-2 border-transparent px-[1.125rem] py-4 text-sm font-semibold whitespace-nowrap transition-colors duration-200 select-none focus-visible:z-10 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-[-1px] disabled:pointer-events-none disabled:opacity-60 motion-reduce:transition-none',
                className,
            )
        "
    >
        <slot />
    </TabsTrigger>
</template>
