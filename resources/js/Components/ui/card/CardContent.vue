<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';

const { class: className = undefined } = defineProps<{ class?: HTMLAttributes['class'] }>();
</script>

<template>
    <div data-slot="card-content" :class="cn('px-(--card-spacing)', className)">
        <slot />
    </div>
</template>
