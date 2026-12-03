<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { DropdownMenuSeparator } from 'reka-ui';
import { cn } from '@/lib/utils';

const { class: className = undefined } = defineProps<{ class?: HTMLAttributes['class'] }>();
</script>

<template>
    <DropdownMenuSeparator
        data-slot="dropdown-menu-separator"
        :class="cn('my-1 h-px bg-border', className)"
    >
        <slot />
    </DropdownMenuSeparator>
</template>
