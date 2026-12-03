<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';

const { class: className = undefined } = defineProps<{ class?: HTMLAttributes['class'] }>();
</script>

<template>
    <div
        data-slot="input-group"
        role="group"
        :class="
            cn(
                'group/input-group border-content-border has-disabled:bg-surface-200 has-[[data-slot=input-group-control]:focus-visible]:border-aq-accent has-[[data-slot=input-group-control]:focus-visible]:ring-aq-accent/50 has-[[data-slot][aria-invalid=true]]:border-destructive has-[[data-slot][aria-invalid=true]]:ring-destructive/20 dark:bg-surface-950 dark:has-disabled:bg-surface-700 dark:has-[[data-slot][aria-invalid=true]]:ring-destructive/40 relative flex h-8 w-full min-w-0 items-center rounded-lg border transition-colors outline-none has-disabled:opacity-50 has-[[data-slot=input-group-control]:focus-visible]:ring-3 has-[[data-slot][aria-invalid=true]]:ring-3 has-[>[data-align=inline-end]]:[&>input]:pr-1.5 has-[>[data-align=inline-start]]:[&>input]:pl-1.5',
                className,
            )
        "
    >
        <slot />
    </div>
</template>
