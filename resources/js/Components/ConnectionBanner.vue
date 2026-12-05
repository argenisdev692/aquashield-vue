<script setup lang="ts">
/**
 * Says that the server cannot be reached, on every screen. The live region stays
 * mounted and only its content changes, so screen readers announce it.
 */
import { WifiOff, X } from '@lucide/vue';
import { Button } from '@/Components/ui/button';
import {
    useConnectionMonitor,
    type ConnectionNotice,
} from '@/Modules/Diagnostics/composables/useConnectionMonitor';

const COPY: Record<ConnectionNotice, string> = {
    offline: 'You are offline. Nothing can be saved or loaded until the connection returns.',
    retrying: 'The connection failed. Trying again…',
    load: 'The page could not be loaded. Check your connection.',
    chunk: 'Part of the app did not load. Save your work, then reload the page.',
    write: 'The connection failed while saving. It was not sent again: check whether the change was saved before repeating it.',
};

const { notice, retry, dismiss } = useConnectionMonitor();
const reload = (): void => window.location.reload();
</script>

<template>
    <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        class="pointer-events-none fixed inset-x-0 top-3 z-60 flex justify-center px-4"
    >
        <div
            v-if="notice !== null"
            class="border-aq-warning/50 bg-surface-0 text-surface-800 dark:bg-surface-900 dark:text-surface-100 pointer-events-auto flex max-w-xl flex-wrap items-center gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg"
        >
            <WifiOff class="text-aq-warning-strong size-4 shrink-0" aria-hidden="true" />
            <p class="min-w-0 flex-1 font-medium">{{ COPY[notice] }}</p>
            <Button v-if="notice === 'load'" size="sm" @click="retry">Try again</Button>
            <Button v-if="notice === 'chunk'" size="sm" @click="reload">Reload page</Button>
            <Button
                v-if="notice === 'load' || notice === 'write' || notice === 'chunk'"
                size="icon"
                variant="ghost"
                aria-label="Dismiss connection message"
                @click="dismiss"
            >
                <X class="size-4" aria-hidden="true" />
            </Button>
        </div>
    </div>
</template>
