<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';

const { class: className = undefined } = defineProps<{ class?: HTMLAttributes['class'] }>();
</script>

<template>
    <caption
        data-slot="table-caption"
        :class="cn('mt-4 text-sm text-surface-500 dark:text-surface-300', className)"
    >
        <slot />
    </caption>
</template>
