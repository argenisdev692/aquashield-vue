<script setup lang="ts">
/** Download the agreement, ask for a missing one, or say it is not ready. */
import { Download, FileText } from '@lucide/vue';
import { Button } from '@/Components/ui/button';
import { OUTLINE_ACCENT } from '../definitions';

const { ready, canRequest, busy, preparing } = defineProps<{
    ready: boolean;
    canRequest: boolean;
    /** A request of this screen is on its way. */
    busy: boolean;
    preparing: boolean;
}>();

const emit = defineEmits<{ download: []; request: [] }>();
</script>

<template>
    <Button
        v-if="ready"
        type="button"
        variant="outline"
        :class="OUTLINE_ACCENT"
        :disabled="busy"
        @click="emit('download')"
    >
        <Download class="size-4" aria-hidden="true" />
        Download agreement
    </Button>
    <Button
        v-else-if="canRequest"
        type="button"
        variant="outline"
        :class="OUTLINE_ACCENT"
        :disabled="busy || preparing"
        @click="emit('request')"
    >
        <FileText class="size-4" aria-hidden="true" />
        Generate agreement
    </Button>
    <p v-else class="text-surface-600 dark:text-surface-300 text-sm">
        The agreement is not ready yet.
    </p>
</template>
