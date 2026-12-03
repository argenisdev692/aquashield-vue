<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { TabsRoot } from 'reka-ui';
import { cn } from '@/lib/utils';

const { class: className = undefined } = defineProps<{ class?: HTMLAttributes['class'] }>();
const model = defineModel<string>();
</script>

<template>
    <TabsRoot v-model="model" data-slot="tabs" :class="cn('flex flex-col', className)">
        <slot />
    </TabsRoot>
</template>
