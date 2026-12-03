<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';

const { class: className = undefined } = defineProps<{ class?: HTMLAttributes['class'] }>();
</script>

<template>
    <tbody data-slot="table-body" :class="cn('[&_tr:last-child]:border-0', className)">
        <slot />
    </tbody>
</template>
