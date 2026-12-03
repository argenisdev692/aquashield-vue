<script setup lang="ts">
/** Keeps a widget that fails to render from replacing the whole dashboard. */
import { onErrorCaptured, shallowRef } from 'vue';
import { Button } from '@/Components/ui/button';

const emit = defineEmits<{ retry: [] }>();

const failed = shallowRef(false);
const attempt = shallowRef(0);

// Same phrases and production codes as the app-level ErrorBoundary.
const RENDER_FAILURES = /^(setup function|render function)$|#runtime-[01]$/;

onErrorCaptured((error, _instance, info) => {
    if (!RENDER_FAILURES.test(info)) {
        return true;
    }

    console.error('[vue] widget failed to render', {
        name: error instanceof Error ? error.name : typeof error,
        info,
    });
    failed.value = true;

    return false;
});

const retry = (): void => {
    attempt.value += 1;
    failed.value = false;
    emit('retry');
};
</script>

<template>
    <div v-if="failed" role="alert" class="flex flex-col items-center gap-3 px-4 py-10 text-center">
        <p class="text-surface-900 dark:text-surface-0 text-sm font-medium">
            The calendar could not be loaded.
        </p>
        <p class="text-surface-600 dark:text-surface-300 max-w-md text-xs">
            The rest of the dashboard is still available.
        </p>
        <Button variant="outline" size="sm" @click="retry">Try again</Button>
    </div>
    <div v-else :key="attempt" class="contents">
        <slot />
    </div>
</template>
