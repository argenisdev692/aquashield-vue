<script setup lang="ts">
/** A labelled block for long forms with a consistent responsive grid. */
import { useId, type HTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';

const {
    title,
    description = undefined,
    columns = 2,
    class: className = undefined,
} = defineProps<{
    title: string;
    description?: string;
    columns?: 1 | 2 | 3;
    class?: HTMLAttributes['class'];
}>();

const titleId = `${useId()}-title`;
</script>

<template>
    <section :aria-labelledby="titleId" :class="cn('flex flex-col gap-3', className)">
        <div class="flex items-start gap-2.5">
            <span v-if="$slots.icon" class="text-aq-accent mt-0.5" aria-hidden="true">
                <slot name="icon" />
            </span>
            <div class="flex min-w-0 flex-col gap-1">
                <h2
                    :id="titleId"
                    class="font-heading text-surface-800 dark:text-surface-100 text-sm font-semibold"
                >
                    {{ title }}
                </h2>
                <p v-if="description" class="text-surface-600 dark:text-surface-300 text-xs">
                    {{ description }}
                </p>
            </div>
        </div>
        <div
            :class="
                cn(
                    'grid grid-cols-1 gap-3',
                    columns >= 2 && 'sm:grid-cols-2',
                    columns === 3 && 'lg:grid-cols-3',
                )
            "
        >
            <slot />
        </div>
    </section>
</template>
