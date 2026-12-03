<script setup lang="ts">
/** One status spelling and colour for the list and the Studio. */
import { computed } from 'vue';
import { Tag, type TagVariant } from '@/Components/ui/tag';
import type { CampaignStatus } from '@/Modules/Campaigns/types';

const { status } = defineProps<{ status: CampaignStatus }>();

const IN_FLIGHT: ReadonlySet<CampaignStatus> = new Set([
    'script_generating',
    'assets_generating',
    'video_generation_pending',
    'video_generating',
    'assembly_pending',
    'assembling',
]);

const variant = computed<TagVariant>(() => {
    if (status === 'failed') {
        return 'destructive';
    }

    if (status === 'completed' || status === 'published') {
        return 'success';
    }

    return IN_FLIGHT.has(status) ? 'warning' : 'outline';
});
</script>

<template>
    <Tag :variant="variant">{{ status.replaceAll('_', ' ') }}</Tag>
</template>
