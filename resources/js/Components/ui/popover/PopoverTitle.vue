<script setup lang="ts">
import { inject, onBeforeUnmount, useId, type HTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';
import { POPOVER_TITLE_ID } from '.';

const { class: className = undefined } = defineProps<{ class?: HTMLAttributes['class'] }>();

const id = useId();
const titleId = inject(POPOVER_TITLE_ID, undefined);

if (titleId) {
    titleId.value = id;
    onBeforeUnmount(() => {
        titleId.value = undefined;
    });
}
</script>

<template>
    <h2 :id="id" data-slot="popover-title" :class="cn('font-medium', className)">
        <slot />
    </h2>
</template>
