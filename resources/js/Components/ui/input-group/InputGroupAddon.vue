<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';

const { align = 'inline-start', class: className = undefined } = defineProps<{
    align?: 'inline-start' | 'inline-end';
    class?: HTMLAttributes['class'];
}>();

/** A pointer convenience: the keyboard path to the input is Tab. */
const focusInput = (event: MouseEvent): void => {
    if ((event.target as HTMLElement).closest('button')) {
        return;
    }

    (event.currentTarget as HTMLElement).parentElement?.querySelector('input')?.focus();
};
</script>

<template>
    <div
        data-slot="input-group-addon"
        :data-align="align"
        :class="
            cn(
                'text-surface-500 dark:text-surface-300 flex h-auto cursor-text items-center justify-center gap-2 py-1.5 text-sm font-medium select-none [&>svg]:size-4',
                align === 'inline-start'
                    ? 'order-first pl-2 has-[>button]:ml-[-0.3rem]'
                    : 'order-last pr-2 has-[>button]:mr-[-0.3rem]',
                className,
            )
        "
        @click="focusInput"
    >
        <slot />
    </div>
</template>
