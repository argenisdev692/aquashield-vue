<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { DropdownMenuLabel } from 'reka-ui';
import { cn } from '@/lib/utils';

const { class: className = undefined } = defineProps<{ class?: HTMLAttributes['class'] }>();
</script>

<template>
    <DropdownMenuLabel
        data-slot="dropdown-menu-label"
        :class="cn('px-2 py-1.5 text-sm font-medium', className)"
    >
        <slot />
    </DropdownMenuLabel>
</template>
