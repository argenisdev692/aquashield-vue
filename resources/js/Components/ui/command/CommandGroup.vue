<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { ListboxGroup, ListboxGroupLabel } from 'reka-ui';
import { cn } from '@/lib/utils';

const { heading = undefined, class: className = undefined } = defineProps<{
    heading?: string;
    class?: HTMLAttributes['class'];
}>();
</script>

<template>
    <ListboxGroup data-slot="command-group" :class="cn('overflow-hidden p-1', className)">
        <ListboxGroupLabel
            v-if="heading"
            class="text-surface-500 dark:text-surface-400 px-2 py-1.5 text-xs font-medium"
        >
            {{ heading }}
        </ListboxGroupLabel>
        <slot />
    </ListboxGroup>
</template>
