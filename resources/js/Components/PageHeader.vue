<script setup lang="ts">
/** Page title, optional subtitle and actions, followed by the flash region. */
import FlashBanner from '@/Components/FlashBanner.vue';

const { title, subtitle = undefined } = defineProps<{ title: string; subtitle?: string }>();
</script>

<template>
    <div class="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 sm:items-center">
        <div class="min-w-0">
            <h1 class="text-surface-900 dark:text-surface-0 text-2xl font-bold tracking-tight">
                {{ title }}
            </h1>
            <p
                v-if="subtitle"
                class="text-surface-600 dark:text-surface-300 mt-1 max-w-prose text-sm"
            >
                {{ subtitle }}
            </p>
        </div>
        <div v-if="$slots.actions" class="flex shrink-0 flex-wrap items-center gap-2">
            <slot name="actions" />
        </div>
    </div>
    <FlashBanner class="mt-4" />
</template>
