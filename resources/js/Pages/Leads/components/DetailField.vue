<script setup lang="ts">
/** One term/description pair of the lead file. */
defineProps<{ label: string; value?: string | null }>();
</script>

<template>
    <div class="flex flex-col gap-0.5">
        <dt
            class="text-surface-500 dark:text-surface-300 text-xs font-medium tracking-wide uppercase"
        >
            {{ label }}
        </dt>
        <dd class="text-surface-900 dark:text-surface-100 text-sm break-words">
            <slot>{{ value || '—' }}</slot>
        </dd>
    </div>
</template>
