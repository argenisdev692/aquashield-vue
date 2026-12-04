<script setup lang="ts">
/** The unread count on a navigation row. Screen readers get the exact number. */
import { cn } from '@/lib/utils';

const { count, class: className = undefined } = defineProps<{
    count: number;
    class?: string;
}>();
</script>

<template>
    <span
        :class="
            cn(
                'bg-aq-accent text-aq-void grid h-5 min-w-5 shrink-0 place-items-center rounded-full px-1 text-xs font-semibold tabular-nums',
                className,
            )
        "
    >
        <span aria-hidden="true">{{ count > 99 ? '99+' : count }}</span>
        <span class="sr-only">{{ count }} unread</span>
    </span>
</template>
