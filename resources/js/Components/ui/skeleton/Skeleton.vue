<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';

const { class: className = undefined } = defineProps<{ class?: HTMLAttributes['class'] }>();
</script>

<template>
    <div
        data-slot="skeleton"
        :class="
            cn(
                'animate-pulse rounded-md bg-surface-100 motion-reduce:animate-none dark:bg-surface-800',
                className,
            )
        "
    >
        <slot />
    </div>
</template>
