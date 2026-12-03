<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { DialogDescription } from 'reka-ui';
import { cn } from '@/lib/utils';

const { class: className = undefined } = defineProps<{ class?: HTMLAttributes['class'] }>();
</script>

<template>
    <DialogDescription
        data-slot="dialog-description"
        :class="cn('text-sm text-surface-500 dark:text-surface-300', className)"
    >
        <slot />
    </DialogDescription>
</template>
