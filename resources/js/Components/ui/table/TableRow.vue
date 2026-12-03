<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';

const { class: className = undefined } = defineProps<{ class?: HTMLAttributes['class'] }>();
</script>

<template>
    <tr
        data-slot="table-row"
        :class="
            cn(
                'border-b transition-colors hover:bg-surface-100 has-aria-expanded:bg-surface-100 data-[state=selected]:bg-surface-100 dark:hover:bg-surface-800 dark:has-aria-expanded:bg-surface-800 dark:data-[state=selected]:bg-surface-800',
                className,
            )
        "
    >
        <slot />
    </tr>
</template>
