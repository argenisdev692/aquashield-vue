<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';

const { class: className = undefined } = defineProps<{ class?: HTMLAttributes['class'] }>();
</script>

<template>
    <div
        data-slot="card-footer"
        :class="
            cn(
                'flex items-center rounded-b-xl border-t bg-surface-100 p-(--card-spacing) dark:bg-aq-card-hover',
                className,
            )
        "
    >
        <slot />
    </div>
</template>
