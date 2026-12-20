<script setup lang="ts">
/**
 * The green status dot of the welcome screen, with two pulses on arrival.
 * Decorative: the text beside it carries the meaning.
 */
</script>

<template>
    <span aria-hidden="true" class="relative flex size-2 shrink-0">
        <span
            class="bg-aq-success absolute inline-flex size-full animate-[aq-pulse-ring_2.4s_ease-out_2] rounded-full"
        />
        <span class="bg-aq-success relative inline-flex size-2 rounded-full" />
    </span>
</template>
