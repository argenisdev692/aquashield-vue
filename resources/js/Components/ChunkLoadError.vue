<script setup lang="ts">
/**
 * Shown when a lazy chunk fails to load. The usual production cause is a deploy
 * that replaced the hashed files under an open tab, so a reload is the fix.
 */
import { Button } from '@/Components/ui/button';

defineOptions({ inheritAttrs: false });

const reload = (): void => window.location.reload();
</script>

<template>
    <div
        role="alert"
        class="border-aq-danger/40 bg-aq-danger/5 text-aq-danger-strong flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm"
    >
        <span>This section could not be loaded. Reload the page to try again.</span>
        <Button variant="outline" size="sm" @click="reload">Reload page</Button>
    </div>
</template>
