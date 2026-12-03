<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';

const { class: className = undefined } = defineProps<{ class?: HTMLAttributes['class'] }>();
</script>

<template>
    <tfoot
        data-slot="table-footer"
        :class="
            cn(
                'border-t bg-surface-100 font-medium dark:bg-surface-800 [&>tr]:last:border-b-0',
                className,
            )
        "
    >
        <slot />
    </tfoot>
</template>
