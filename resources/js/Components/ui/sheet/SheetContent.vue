<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import {
    DialogClose,
    DialogContent,
    DialogOverlay,
    DialogPortal,
    useForwardPropsEmits,
    type DialogContentEmits,
    type DialogContentProps,
} from 'reka-ui';
import { X } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { Button } from '@/Components/ui/button';

defineOptions({ inheritAttrs: false });

interface Props extends DialogContentProps {
    side?: 'top' | 'right' | 'bottom' | 'left';
    showCloseButton?: boolean;
    class?: HTMLAttributes['class'];
}

const {
    side = 'right',
    showCloseButton = true,
    class: className = undefined,
    ...delegated
} = defineProps<Props>();
const emits = defineEmits<DialogContentEmits>();
const forwarded = useForwardPropsEmits(() => delegated, emits);

const SIDE_CLASSES = {
    top: 'inset-x-0 top-0 h-auto border-b data-open:slide-in-from-top-10 data-closed:slide-out-to-top-10',
    right: 'inset-y-0 right-0 h-full w-3/4 border-l sm:max-w-sm data-open:slide-in-from-right-10 data-closed:slide-out-to-right-10',
    bottom: 'inset-x-0 bottom-0 h-auto border-t data-open:slide-in-from-bottom-10 data-closed:slide-out-to-bottom-10',
    left: 'inset-y-0 left-0 h-full w-3/4 border-r sm:max-w-sm data-open:slide-in-from-left-10 data-closed:slide-out-to-left-10',
} as const;
</script>

<template>
    <DialogPortal>
        <DialogOverlay
            data-slot="sheet-overlay"
            class="bg-aq-overlay/10 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 fixed inset-0 z-50 duration-150 supports-backdrop-filter:backdrop-blur-xs"
        />
        <DialogContent
            v-bind="{ ...forwarded, ...$attrs }"
            data-slot="sheet-content"
            :data-side="side"
            :class="
                cn(
                    'border-aq-content-line bg-aq-card text-surface-700 dark:text-surface-0 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 fixed z-50 flex flex-col gap-4 bg-clip-padding text-sm shadow-lg duration-200 ease-in-out motion-reduce:animate-none',
                    SIDE_CLASSES[side],
                    className,
                )
            "
        >
            <slot />
            <DialogClose v-if="showCloseButton" as-child>
                <Button variant="ghost" size="icon-sm" class="absolute top-3 right-3">
                    <X aria-hidden="true" />
                    <span class="sr-only">Close</span>
                </Button>
            </DialogClose>
        </DialogContent>
    </DialogPortal>
</template>
