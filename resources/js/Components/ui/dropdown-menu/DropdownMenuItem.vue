<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import {
    DropdownMenuItem,
    useForwardPropsEmits,
    type DropdownMenuItemEmits,
    type DropdownMenuItemProps,
} from 'reka-ui';
import { cn } from '@/lib/utils';

interface Props extends DropdownMenuItemProps {
    class?: HTMLAttributes['class'];
}

const { class: className = undefined, ...delegated } = defineProps<Props>();
const emits = defineEmits<DropdownMenuItemEmits>();
const forwarded = useForwardPropsEmits(() => delegated, emits);
</script>

<template>
    <DropdownMenuItem
        v-bind="forwarded"
        data-slot="dropdown-menu-item"
        :class="
            cn(
                'data-highlighted:bg-surface-100 data-highlighted:text-surface-800 dark:data-highlighted:bg-surface-800 dark:data-highlighted:text-surface-0 data-disabled:pointer-events-none relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none data-disabled:opacity-50',
                className,
            )
        "
    >
        <slot />
    </DropdownMenuItem>
</template>
