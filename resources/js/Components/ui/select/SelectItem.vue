<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { SelectItem, SelectItemIndicator, SelectItemText } from 'reka-ui';
import { Check } from '@lucide/vue';
import { cn } from '@/lib/utils';

const {
    value,
    disabled = false,
    class: className = undefined,
} = defineProps<{ value: string | number; disabled?: boolean; class?: HTMLAttributes['class'] }>();
</script>

<template>
    <SelectItem
        data-slot="select-item"
        :value="value"
        :disabled="disabled"
        :class="
            cn(
                'data-highlighted:bg-surface-100 data-highlighted:text-surface-900 dark:data-highlighted:bg-surface-800 dark:data-highlighted:text-surface-0 data-disabled:pointer-events-none relative flex w-full cursor-default items-center gap-1.5 rounded-md py-1 pr-8 pl-1.5 text-sm outline-hidden select-none data-disabled:opacity-50',
                className,
            )
        "
    >
        <SelectItemText class="flex flex-1 shrink-0 gap-2 whitespace-nowrap">
            <slot />
        </SelectItemText>
        <SelectItemIndicator
            class="pointer-events-none absolute right-2 flex size-4 items-center justify-center"
        >
            <Check class="size-4" aria-hidden="true" />
        </SelectItemIndicator>
    </SelectItem>
</template>
