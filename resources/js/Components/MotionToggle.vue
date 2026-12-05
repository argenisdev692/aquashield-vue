<script setup lang="ts">
/** Pauses or resumes the decorative animations on every screen. */
import { Pause, Play } from '@lucide/vue';
import { useMotionPause } from '@/lib/motion-pause';

const { paused, toggle } = useMotionPause();
</script>

<template>
    <button
        type="button"
        :aria-label="paused ? 'Play animations' : 'Pause animations'"
        :title="paused ? 'Play animations' : 'Pause animations'"
        class="text-surface-600 hover:bg-surface-100 focus-visible:outline-aq-focus dark:text-surface-300 dark:hover:bg-surface-800 grid size-9 shrink-0 place-items-center rounded-lg transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:hidden"
        @click="toggle"
    >
        <Play v-if="paused" class="size-4" aria-hidden="true" />
        <Pause v-else class="size-4" aria-hidden="true" />
    </button>
</template>
