<script setup lang="ts">
/**
 * Rail collapse/expand. Collapsed, the mark itself is the button and hover or
 * focus swaps it for the open-panel arrow; the accessible name never depends on
 * the hover.
 */
import { PanelLeftClose, PanelLeftOpen } from '@lucide/vue';
import BrandMark from '@/Components/BrandMark.vue';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/Components/ui/tooltip';

const { collapsed, controls } = defineProps<{ collapsed: boolean; controls: string }>();
const emit = defineEmits<{ toggle: [] }>();
</script>

<template>
    <button
        v-if="collapsed"
        type="button"
        aria-label="Expand navigation"
        aria-expanded="false"
        :aria-controls="controls"
        class="group text-surface-500 hover:bg-surface-100 hover:text-surface-900 focus-visible:outline-aq-focus dark:text-surface-300 dark:hover:bg-surface-800 dark:hover:text-surface-0 relative grid size-10 place-items-center rounded-lg transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
        @click="emit('toggle')"
    >
        <BrandMark
            compact
            class="absolute inset-0 m-auto transition-opacity duration-150 group-hover:opacity-0 group-focus-visible:opacity-0 motion-reduce:transition-none"
        />
        <PanelLeftOpen
            class="absolute inset-0 m-auto size-4 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none"
            aria-hidden="true"
        />
    </button>
    <Tooltip v-else>
        <TooltipTrigger as-child>
            <button
                type="button"
                aria-label="Collapse navigation"
                aria-expanded="true"
                :aria-controls="controls"
                class="text-surface-500 hover:bg-surface-100 hover:text-surface-900 focus-visible:outline-aq-focus dark:text-surface-300 dark:hover:bg-surface-800 dark:hover:text-surface-0 grid size-8 shrink-0 place-items-center rounded-md transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                @click="emit('toggle')"
            >
                <PanelLeftClose class="size-4 shrink-0" aria-hidden="true" />
            </button>
        </TooltipTrigger>
        <TooltipContent side="bottom">Collapse navigation</TooltipContent>
    </Tooltip>
</template>
