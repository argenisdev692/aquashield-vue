<script setup lang="ts">
/** The title line of one affected area. */
import { Ruler } from '@lucide/vue';
import { Tag } from '@/Components/ui/tag';
import { SOFT_TAG } from '../definitions';
import ClaimIcon from './ClaimIcon.vue';

const { area } = defineProps<{ area: Modules.ScopeSheets.Data.ScopeSheetZoneData }>();
</script>

<template>
    <div class="flex flex-wrap items-center gap-2">
        <ClaimIcon :icon="Ruler" class="size-5 shrink-0" />
        <h2 class="text-surface-900 dark:text-surface-0 text-lg font-bold wrap-anywhere">
            {{ String(area.position).padStart(2, '0') }} · {{ area.zone_name }}
        </h2>
        <Tag :class="SOFT_TAG">
            {{ area.photos.length }} {{ area.photos.length === 1 ? 'photo' : 'photos' }}
        </Tag>
    </div>
</template>
