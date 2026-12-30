<script setup lang="ts">
/** The status as a word; the colour only repeats it. */
import { Tag, type TagVariant } from '@/Components/ui/tag';
import { isStatus, STATUS_LABELS, type EstimateStatus } from '../definitions';

const { status } = defineProps<{ status: string }>();

const VARIANTS: Record<EstimateStatus, TagVariant> = {
    draft: 'default',
    sent: 'warning',
    approved: 'success',
    rejected: 'destructive',
};
</script>

<template>
    <Tag
        :variant="isStatus(status) ? VARIANTS[status] : 'default'"
        class="tracking-normal normal-case"
    >
        {{ isStatus(status) ? STATUS_LABELS[status] : status }}
    </Tag>
</template>
