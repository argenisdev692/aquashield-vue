<script setup lang="ts">
/**
 * A value outside the enum is shown as itself, never as "Draft": a wrong
 * lifecycle badge is worse than a raw value.
 */
import { computed } from 'vue';
import { Tag, type TagVariant } from '@/Components/ui/tag';
import { isPostStatus, postStatusLabel } from '@/Modules/Post/schemas/post';

const { status, deleted = false } = defineProps<{ status: string; deleted?: boolean }>();

const tag = computed<{ label: string; variant: TagVariant }>(() => {
    if (deleted) {
        return { label: 'Deleted', variant: 'destructive' };
    }

    if (!isPostStatus(status)) {
        return { label: status, variant: 'outline' };
    }

    const variants = { published: 'success', scheduled: 'warning', draft: 'outline' } as const;

    return { label: postStatusLabel(status), variant: variants[status] };
});
</script>

<template>
    <Tag :variant="tag.variant">{{ tag.label }}</Tag>
</template>
