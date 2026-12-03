<script setup lang="ts">
import { ArrowLeft } from '@lucide/vue';

const emit = defineEmits<{ back: [] }>();
</script>

<template>
    <button
        type="button"
        class="text-aq-ink-muted hover:text-aq-ink focus-visible:outline-aq-accent mb-4 -ml-1 inline-flex items-center gap-1.5 self-start rounded-md px-1 py-0.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
        @click="emit('back')"
    >
        <ArrowLeft aria-hidden="true" class="size-4" />
        Back to sign in
    </button>
</template>
