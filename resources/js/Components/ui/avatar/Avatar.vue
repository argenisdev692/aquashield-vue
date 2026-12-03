<script setup lang="ts">
/**
 * Local edit to the upstream primitive: no blend-mode border ring. The square
 * `::after` was clipped into four stray strokes by `rounded-full`.
 */
import type { HTMLAttributes } from 'vue';
import { AvatarRoot } from 'reka-ui';
import { cn } from '@/lib/utils';

const { size = 'default', class: className = undefined } = defineProps<{
    size?: 'default' | 'sm' | 'lg';
    class?: HTMLAttributes['class'];
}>();
</script>

<template>
    <AvatarRoot
        data-slot="avatar"
        :data-size="size"
        :class="
            cn(
                'group/avatar bg-surface-200 dark:bg-surface-700 relative flex shrink-0 overflow-hidden rounded-full select-none has-[img]:bg-transparent',
                size === 'sm' ? 'size-6' : size === 'lg' ? 'size-11' : 'size-8',
                className,
            )
        "
    >
        <slot />
    </AvatarRoot>
</template>
