<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';
import { tagVariants, type TagVariant } from '.';

const { variant = 'default', class: className = undefined } = defineProps<{
    variant?: TagVariant;
    class?: HTMLAttributes['class'];
}>();
</script>

<template>
    <span :class="cn(tagVariants({ variant }), className)">
        <slot />
    </span>
</template>
