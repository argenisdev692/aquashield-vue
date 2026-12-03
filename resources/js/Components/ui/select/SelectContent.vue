<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import {
    SelectContent,
    SelectPortal,
    SelectScrollDownButton,
    SelectScrollUpButton,
    SelectViewport,
    useForwardPropsEmits,
    type SelectContentEmits,
    type SelectContentProps,
} from 'reka-ui';
import { ChevronDown, ChevronUp } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { getCspNonce } from '@/lib/csp';

defineOptions({ inheritAttrs: false });

interface Props extends SelectContentProps {
    class?: HTMLAttributes['class'];
}

const {
    position = 'popper',
    sideOffset = 6,
    class: className = undefined,
    ...delegated
} = defineProps<Props>();
const emits = defineEmits<SelectContentEmits>();
const forwarded = useForwardPropsEmits(() => ({ ...delegated, position, sideOffset }), emits);
const nonce = getCspNonce();
</script>

<template>
    <SelectPortal>
        <SelectContent
            v-bind="{ ...forwarded, ...$attrs }"
            data-slot="select-content"
            :class="
                cn(
                    'bg-surface-0 text-surface-700 ring-foreground/10 dark:bg-surface-900 dark:text-surface-0 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2 relative isolate z-50 max-h-(--reka-select-content-available-height) w-(--reka-select-trigger-width) min-w-36 overflow-hidden rounded-lg shadow-md ring-1 duration-100',
                    className,
                )
            "
        >
            <SelectScrollUpButton
                class="bg-surface-0 dark:bg-surface-900 flex w-full cursor-default items-center justify-center py-1"
            >
                <ChevronUp class="size-4" aria-hidden="true" />
            </SelectScrollUpButton>
            <SelectViewport :nonce="nonce" class="p-1">
                <slot />
            </SelectViewport>
            <SelectScrollDownButton
                class="bg-surface-0 dark:bg-surface-900 flex w-full cursor-default items-center justify-center py-1"
            >
                <ChevronDown class="size-4" aria-hidden="true" />
            </SelectScrollDownButton>
        </SelectContent>
    </SelectPortal>
</template>
