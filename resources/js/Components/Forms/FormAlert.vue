<script setup lang="ts">
/**
 * One message about the whole form, such as refused credentials or an expired
 * invitation: nothing a single field could own. It stays until the user acts,
 * and `useFocusFirstInvalid` can move focus to it.
 */
const { message = undefined } = defineProps<{ message?: string | null }>();
</script>

<template>
    <p
        v-if="message"
        data-form-alert
        role="alert"
        tabindex="-1"
        class="border-aq-danger/40 bg-aq-danger/5 text-aq-danger-strong focus-visible:outline-aq-focus rounded-lg border px-3 py-2.5 text-sm font-medium transition-shadow duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
    >
        {{ message }}
    </p>
</template>
