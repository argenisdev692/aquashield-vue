<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { SelectIcon, SelectTrigger } from 'reka-ui';
import { ChevronDown } from '@lucide/vue';
import { cn } from '@/lib/utils';

const { size = 'default', class: className = undefined } = defineProps<{
    size?: 'sm' | 'default';
    class?: HTMLAttributes['class'];
}>();
</script>

<template>
    <!-- Plain `h-9` / `h-7` so call-site height overrides merge cleanly. -->
    <SelectTrigger
        data-slot="select-trigger"
        :data-size="size"
        :class="
            cn(
                'border-content-border bg-surface-0 text-surface-700 focus-visible:border-aq-accent focus-visible:ring-aq-accent/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 data-placeholder:text-surface-500 dark:bg-surface-900 dark:text-surface-100 dark:hover:bg-surface-800 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 flex w-fit items-center justify-between gap-1.5 rounded-lg border py-1.5 pr-2.5 pl-3 text-sm whitespace-nowrap transition-colors outline-none select-none focus-visible:ring-3 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:ring-3 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&>span]:line-clamp-1 [&>span]:text-left',
                size === 'sm' ? 'h-7 rounded-[min(var(--radius-md),10px)] text-xs' : 'h-9',
                className,
            )
        "
    >
        <slot />
        <SelectIcon as-child>
            <ChevronDown
                class="text-surface-500 dark:text-surface-300 pointer-events-none size-4"
                aria-hidden="true"
            />
        </SelectIcon>
    </SelectTrigger>
</template>
