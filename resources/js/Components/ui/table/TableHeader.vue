<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';

const { class: className = undefined } = defineProps<{ class?: HTMLAttributes['class'] }>();
</script>

<template>
    <thead data-slot="table-header" :class="cn('[&_tr]:border-b', className)">
        <slot />
    </thead>
</template>
