<script setup lang="ts">
/** A row inside "Sign-in options". */
import type { Component } from 'vue';
import { ChevronRight } from '@lucide/vue';

const { icon, label } = defineProps<{ icon: Component; label: string }>();
const emit = defineEmits<{ choose: [] }>();
</script>

<template>
    <button
        type="button"
        class="group text-aq-ink hover:bg-aq-overlay/50 focus-visible:outline-aq-accent flex min-h-11 w-full items-center gap-3 rounded-lg py-2 pr-2.5 pl-2 text-left text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
        @click="emit('choose')"
    >
        <span
            class="bg-aq-accent/15 text-aq-accent flex size-9 shrink-0 items-center justify-center rounded-lg"
        >
            <component :is="icon" aria-hidden="true" class="size-4" />
        </span>
        <span class="grow">{{ label }}</span>
        <ChevronRight
            aria-hidden="true"
            class="text-aq-ink-muted size-4 shrink-0 transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none"
        />
    </button>
</template>
