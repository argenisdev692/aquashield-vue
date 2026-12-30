<script setup lang="ts">
/** The status as a word; the colour only repeats it. */
import { Tag, type TagVariant } from '@/Components/ui/tag';
import { isStatus, STATUS_LABELS, type InvoiceStatus } from '../definitions';

const { status } = defineProps<{ status: string }>();

const VARIANTS: Record<InvoiceStatus, TagVariant> = {
    draft: 'default',
    sent: 'warning',
    paid: 'success',
    cancelled: 'destructive',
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
