<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import {
    TooltipArrow,
    TooltipContent,
    TooltipPortal,
    useForwardPropsEmits,
    type TooltipContentEmits,
    type TooltipContentProps,
} from 'reka-ui';
import { cn } from '@/lib/utils';

defineOptions({ inheritAttrs: false });

interface Props extends TooltipContentProps {
    class?: HTMLAttributes['class'];
}

const {
    side = 'top',
    sideOffset = 4,
    class: className = undefined,
    ...delegated
} = defineProps<Props>();
const emits = defineEmits<TooltipContentEmits>();
const forwarded = useForwardPropsEmits(() => ({ ...delegated, side, sideOffset }), emits);
</script>

<template>
    <TooltipPortal>
        <TooltipContent
            v-bind="{ ...forwarded, ...$attrs }"
            data-slot="tooltip-content"
            :class="
                cn(
                    'bg-foreground text-background animate-in fade-in-0 zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 inline-flex w-fit max-w-xs origin-(--reka-tooltip-content-transform-origin) items-center gap-1.5 rounded-md px-3 py-1.5 text-xs motion-reduce:animate-none',
                    className,
                )
            "
        >
            <slot />
            <TooltipArrow class="fill-foreground z-50" />
        </TooltipContent>
    </TooltipPortal>
</template>
