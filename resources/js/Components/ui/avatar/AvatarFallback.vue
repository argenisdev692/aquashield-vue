<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { AvatarFallback } from 'reka-ui';
import { cn } from '@/lib/utils';

const { class: className = undefined } = defineProps<{ class?: HTMLAttributes['class'] }>();
</script>

<template>
    <AvatarFallback
        data-slot="avatar-fallback"
        :class="
            cn(
                'bg-surface-100 text-surface-700 dark:bg-surface-800 dark:text-surface-0 flex size-full items-center justify-center rounded-full text-sm',
                className,
            )
        "
    >
        <slot />
    </AvatarFallback>
</template>
