<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';

/* A real heading, so a screen reader can jump between sections. */
const { class: className = undefined, as = 'h2' } = defineProps<{
    class?: HTMLAttributes['class'];
    as?: 'h2' | 'h3';
}>();
</script>

<template>
    <component
        :is="as"
        data-slot="card-title"
        :class="
            cn(
                'font-heading text-base leading-snug font-medium group-data-[size=sm]/card:text-sm',
                className,
            )
        "
    >
        <slot />
    </component>
</template>
