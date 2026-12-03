<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { ListboxItem } from 'reka-ui';
import { Check } from '@lucide/vue';
import { cn } from '@/lib/utils';

const {
    value,
    disabled = false,
    checked = false,
    class: className = undefined,
} = defineProps<{
    value: string;
    disabled?: boolean;
    /** Marks the row that matches the current selection. */
    checked?: boolean;
    class?: HTMLAttributes['class'];
}>();

const emit = defineEmits<{ select: [] }>();
</script>

<template>
    <ListboxItem
        data-slot="command-item"
        :value="value"
        :disabled="disabled"
        :class="
            cn(
                'data-highlighted:bg-surface-100 data-highlighted:text-surface-900 dark:data-highlighted:bg-surface-800 dark:data-highlighted:text-surface-0 data-disabled:pointer-events-none relative flex cursor-default items-center gap-2 rounded-lg px-2 py-1.5 text-sm outline-hidden select-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
                className,
            )
        "
        @select.prevent="emit('select')"
    >
        <slot />
        <template v-if="checked">
            <Check class="ml-auto" aria-hidden="true" />
            <span class="sr-only">(selected)</span>
        </template>
    </ListboxItem>
</template>
