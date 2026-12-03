<script setup lang="ts">
/**
 * Last line of defence for a screen that cannot render.
 *
 * Vue routes event-handler and watcher errors through the same hook as render
 * errors. Only a failed setup or render replaces the screen: a failed click
 * leaves a working page, which must not be thrown away.
 */
import { onErrorCaptured, onScopeDispose, shallowRef } from 'vue';
import { router } from '@inertiajs/vue3';
import { Button } from '@/Components/ui/button';
import { reportClientError } from '@/Modules/Diagnostics/composables/clientErrors';

const failed = shallowRef(false);
const attempt = shallowRef(0);

// Production builds report an error-reference URL instead of the phrase.
const RENDER_FAILURES = /^(setup function|render function)$|#runtime-[01]$/;

onErrorCaptured((error, _instance, info) => {
    if (!RENDER_FAILURES.test(info)) {
        return true;
    }

    // The error's message can quote user data, so only its class is recorded.
    console.error('[vue] screen failed to render', {
        name: error instanceof Error ? error.name : typeof error,
        info,
    });
    reportClientError('render', error, info);
    failed.value = true;

    return false;
});

// Navigating away is a recovery: the next page is a different tree.
onScopeDispose(
    router.on('navigate', () => {
        failed.value = false;
    }),
);

const retry = (): void => {
    attempt.value += 1;
    failed.value = false;
};

const reload = (): void => window.location.reload();
</script>

<template>
    <main
        v-if="failed"
        class="bg-surface-50 dark:bg-surface-950 grid min-h-dvh place-items-center px-4 py-10"
    >
        <div
            role="alert"
            class="border-aq-shell-line bg-surface-0 dark:bg-surface-900 w-full max-w-md rounded-xl border p-6 shadow-sm"
        >
            <h1 class="text-surface-900 dark:text-surface-0 text-lg font-semibold tracking-tight">
                Something went wrong
            </h1>
            <p class="text-surface-600 dark:text-surface-300 mt-2 text-sm">
                The page could not be rendered. Your data was not changed.
            </p>
            <div class="mt-5 flex flex-wrap gap-2">
                <Button @click="reload">Reload page</Button>
                <Button variant="outline" @click="retry">Try again</Button>
            </div>
        </div>
    </main>
    <div v-else :key="attempt" class="contents">
        <slot />
    </div>
</template>
