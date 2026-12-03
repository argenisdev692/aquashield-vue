<script setup lang="ts">
import { Skeleton } from '@/Components/ui/skeleton';
</script>

<template>
    <div class="p-4" aria-busy="true">
        <Skeleton class="mb-3 h-8 w-56" />
        <div class="grid grid-cols-7 gap-2">
            <Skeleton v-for="index in 42" :key="index" class="h-20 rounded-lg" />
        </div>
    </div>
</template>
