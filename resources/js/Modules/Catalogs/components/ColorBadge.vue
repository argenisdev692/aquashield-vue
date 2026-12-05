<script setup lang="ts">
/**
 * A label on the record's own colour. The text carries the meaning, never the
 * fill alone, and `forced-color-adjust-none` keeps both under high contrast.
 */
import { computed } from 'vue';
import { cn } from '@/lib/utils';
import { HEX_COLOR, readableInk } from '../color';

const { color, label } = defineProps<{ color: string; label: string }>();

const INK_CLASS = { light: 'text-aq-swatch-light', dark: 'text-aq-swatch-dark' } as const;

/* Only a well-formed value reaches `style`. */
const ink = computed(() => (HEX_COLOR.test(color) ? INK_CLASS[readableInk(color)] : null));
</script>

<template>
    <span v-if="ink === null">{{ label }}</span>
    <span
        v-else
        :class="
            cn(
                'border-surface-300 dark:border-surface-600 inline-flex max-w-full items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold forced-color-adjust-none',
                ink,
            )
        "
        :style="{ backgroundColor: color }"
    >
        <span class="truncate">{{ label }}</span>
    </span>
</template>
