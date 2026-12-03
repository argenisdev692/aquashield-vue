<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { DialogTitle } from 'reka-ui';
import { cn } from '@/lib/utils';

const { class: className = undefined } = defineProps<{ class?: HTMLAttributes['class'] }>();
</script>

<template>
    <DialogTitle
        data-slot="sheet-title"
        :class="
            cn('font-heading text-base font-medium text-surface-900 dark:text-surface-0', className)
        "
    >
        <slot />
    </DialogTitle>
</template>
