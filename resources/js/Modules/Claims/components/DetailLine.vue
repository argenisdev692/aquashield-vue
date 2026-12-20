<script setup lang="ts">
/** One "label: value" line of a claim card. */
import NotSet from '@/Components/NotSet.vue';

const { label, value = null } = defineProps<{ label: string; value?: string | null }>();
</script>

<template>
    <p class="text-sm wrap-anywhere">
        <span class="text-surface-600 dark:text-surface-300">{{ label }}: </span>
        <span class="text-surface-900 dark:text-surface-0 font-semibold">
            <NotSet v-if="value === null || value === ''" />
            <template v-else>{{ value }}</template>
        </span>
    </p>
</template>
