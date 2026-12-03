<script setup lang="ts">
/** The hint or error line under a control. Ids derive from the control id. */
const {
    id,
    hint = undefined,
    error = undefined,
} = defineProps<{
    id: string;
    hint?: string;
    error?: string;
}>();
</script>

<template>
    <p
        v-if="hint && !error"
        :id="`${id}-hint`"
        class="text-surface-600 dark:text-surface-300 text-xs"
    >
        {{ hint }}
    </p>
    <p
        v-if="error"
        :id="`${id}-error`"
        role="alert"
        class="text-aq-danger-strong text-xs font-medium"
    >
        {{ error }}
    </p>
</template>
