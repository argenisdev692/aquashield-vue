<script setup lang="ts">
/** Holds the editor's place while its chunk loads, so the form does not jump. */
import { Skeleton } from '@/Components/ui/skeleton';

defineOptions({ inheritAttrs: false });
</script>

<template>
    <div role="status">
        <span class="sr-only">Loading the editor</span>
        <Skeleton class="h-80 w-full rounded-xl" />
    </div>
</template>
