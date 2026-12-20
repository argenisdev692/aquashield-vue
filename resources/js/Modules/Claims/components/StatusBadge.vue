<script setup lang="ts">
/** A claim status in its own catalogue colour, or neutral when it has none. */
import { Tag } from '@/Components/ui/tag';
import ColorBadge from '@/Modules/Catalogs/components/ColorBadge.vue';

const { label, color } = defineProps<{ label: string; color: string | null }>();
</script>

<template>
    <Tag v-if="color === null || color === ''" class="tracking-normal normal-case">{{ label }}</Tag>
    <ColorBadge v-else :color="color" :label="label" />
</template>
