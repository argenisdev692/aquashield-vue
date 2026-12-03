<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import {
    DropdownMenuContent,
    DropdownMenuPortal,
    useForwardPropsEmits,
    type DropdownMenuContentEmits,
    type DropdownMenuContentProps,
} from 'reka-ui';
import { cn } from '@/lib/utils';

defineOptions({ inheritAttrs: false });

interface Props extends DropdownMenuContentProps {
    class?: HTMLAttributes['class'];
}

const {
    align = 'end',
    sideOffset = 4,
    class: className = undefined,
    ...delegated
} = defineProps<Props>();
const emits = defineEmits<DropdownMenuContentEmits>();
const forwarded = useForwardPropsEmits(() => ({ ...delegated, align, sideOffset }), emits);
</script>

<template>
    <DropdownMenuPortal>
        <DropdownMenuContent
            v-bind="{ ...forwarded, ...$attrs }"
            data-slot="dropdown-menu-content"
            :class="
                cn(
                    'border-surface-200 bg-surface-0 text-surface-700 dark:border-surface-700 dark:bg-surface-900 dark:text-surface-0 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 max-h-(--reka-dropdown-menu-content-available-height) min-w-[8rem] origin-(--reka-dropdown-menu-content-transform-origin) overflow-x-hidden overflow-y-auto rounded-md border p-1 shadow-md duration-100',
                    className,
                )
            "
        >
            <slot />
        </DropdownMenuContent>
    </DropdownMenuPortal>
</template>
