<script setup lang="ts">
/**
 * Portal, scrim and popup. `overlayClass` is a local addition: the default scrim
 * is deliberately faint, and a blocking alert (idle session) needs a heavier one.
 *
 * Focus trapping, focus return and Escape come from Reka UI.
 */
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
    showCloseButton?: boolean;
    overlayClass?: HTMLAttributes['class'];
    class?: HTMLAttributes['class'];
}

const {
    showCloseButton = true,
    overlayClass = undefined,
    class: className = undefined,
    ...delegated
} = defineProps<Props>();
const emits = defineEmits<DialogContentEmits>();
const forwarded = useForwardPropsEmits(() => delegated, emits);
</script>

<template>
    <DialogPortal>
        <DialogOverlay
            data-slot="dialog-overlay"
            :class="
                cn(
                    'bg-aq-overlay/10 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 fixed inset-0 isolate z-50 duration-100 supports-backdrop-filter:backdrop-blur-xs',
                    overlayClass,
                )
            "
        />
        <DialogContent
            v-bind="{ ...forwarded, ...$attrs }"
            data-slot="dialog-content"
            :class="
                cn(
                    'bg-aq-card text-surface-700 ring-aq-content-line dark:text-surface-0 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 fixed top-1/2 left-1/2 z-50 grid max-h-[calc(100dvh-2rem)] w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto rounded-xl p-4 text-sm ring-1 duration-100 outline-none sm:max-w-sm',
                    className,
                )
            "
        >
            <slot />
            <DialogClose v-if="showCloseButton" as-child>
                <Button variant="ghost" size="icon-sm" class="absolute top-2 right-2">
                    <X aria-hidden="true" />
                    <span class="sr-only">Close</span>
                </Button>
            </DialogClose>
        </DialogContent>
    </DialogPortal>
</template>
