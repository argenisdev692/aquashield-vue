<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';

const { class: className = undefined } = defineProps<{ class?: HTMLAttributes['class'] }>();
</script>

<template>
    <td
        data-slot="table-cell"
        :class="cn('p-2 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0', className)"
    >
        <slot />
    </td>
</template>
