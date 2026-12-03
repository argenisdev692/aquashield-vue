<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';

const { class: className = undefined } = defineProps<{ class?: HTMLAttributes['class'] }>();
</script>

<template>
    <div data-slot="dialog-header" :class="cn('flex flex-col gap-2', className)">
        <slot />
    </div>
</template>
