<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { TabsList } from 'reka-ui';
import { cn } from '@/lib/utils';

const { class: className = undefined } = defineProps<{ class?: HTMLAttributes['class'] }>();
</script>

<template>
    <TabsList
        data-slot="tabs-list"
        :class="
            cn(
                'relative flex w-full items-center overflow-x-auto overscroll-x-contain border-b border-surface-200 bg-transparent [scrollbar-width:none] dark:border-surface-700 [&::-webkit-scrollbar]:hidden',
                className,
            )
        "
    >
        <slot />
    </TabsList>
</template>
