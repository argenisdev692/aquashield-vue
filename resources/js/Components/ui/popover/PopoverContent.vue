<script setup lang="ts">
import { provide, shallowRef, type HTMLAttributes } from 'vue';
import {
    PopoverContent,
    PopoverPortal,
    useForwardPropsEmits,
    type PopoverContentEmits,
    type PopoverContentProps,
} from 'reka-ui';
import { cn } from '@/lib/utils';
import { POPOVER_TITLE_ID } from '.';

defineOptions({ inheritAttrs: false });

interface Props extends PopoverContentProps {
    class?: HTMLAttributes['class'];
}

const {
    align = 'center',
    sideOffset = 4,
    class: className = undefined,
    ...delegated
} = defineProps<Props>();
const emits = defineEmits<PopoverContentEmits>();
const forwarded = useForwardPropsEmits(() => ({ ...delegated, align, sideOffset }), emits);

const titleId = shallowRef<string>();
provide(POPOVER_TITLE_ID, titleId);
</script>

<template>
    <PopoverPortal>
        <PopoverContent
            v-bind="{ ...forwarded, ...$attrs }"
            data-slot="popover-content"
            :aria-labelledby="titleId"
            :class="
                cn(
                    'border-surface-200 bg-surface-0 text-surface-700 dark:border-surface-700 dark:bg-surface-900 dark:text-surface-0 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 flex w-72 origin-(--reka-popover-content-transform-origin) flex-col gap-2.5 rounded-lg border p-2.5 text-sm shadow-md outline-hidden duration-100',
                    className,
                )
            "
        >
            <slot />
        </PopoverContent>
    </PopoverPortal>
</template>
