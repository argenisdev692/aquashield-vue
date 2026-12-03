<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { DialogTitle } from 'reka-ui';
import { cn } from '@/lib/utils';

const { class: className = undefined } = defineProps<{ class?: HTMLAttributes['class'] }>();
</script>

<template>
    <DialogTitle
        data-slot="dialog-title"
        :class="cn('font-heading text-base leading-none font-medium', className)"
    >
        <slot />
    </DialogTitle>
</template>
