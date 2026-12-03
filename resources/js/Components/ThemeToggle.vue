<script setup lang="ts">
import { Moon, Sun } from '@lucide/vue';
import { useTheme } from '@/lib/theme';

const { isDark, toggleTheme } = useTheme();
</script>

<template>
    <button
        type="button"
        class="text-surface-700 hover:bg-surface-100 focus-visible:outline-aq-focus dark:text-surface-100 dark:hover:bg-surface-800 grid size-9 place-items-center rounded-lg transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
        :aria-label="isDark ? 'Switch to light mode' : 'Switch to dark mode'"
        @click="toggleTheme"
    >
        <Sun v-if="isDark" class="size-4" aria-hidden="true" />
        <Moon v-else class="size-4" aria-hidden="true" />
    </button>
</template>
