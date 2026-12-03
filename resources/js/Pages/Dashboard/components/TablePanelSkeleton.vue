<script setup lang="ts">
import { Skeleton } from '@/Components/ui/skeleton';
</script>

<template>
    <div
        class="border-aq-shell-line bg-surface-0 dark:bg-surface-900 rounded-xl border p-4"
        aria-busy="true"
    >
        <Skeleton class="h-8 w-56" />
        <div class="mt-4 flex flex-col gap-2">
            <Skeleton v-for="index in 8" :key="index" class="h-10 w-full" />
        </div>
    </div>
</template>
