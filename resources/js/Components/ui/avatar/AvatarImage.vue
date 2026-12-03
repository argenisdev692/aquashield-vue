<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { AvatarImage } from 'reka-ui';
import { cn } from '@/lib/utils';

const {
    src,
    alt = '',
    class: className = undefined,
} = defineProps<{ src: string; alt?: string; class?: HTMLAttributes['class'] }>();
</script>

<template>
    <AvatarImage
        data-slot="avatar-image"
        :src="src"
        :alt="alt"
        :class="cn('aspect-square size-full', className)"
    />
</template>
