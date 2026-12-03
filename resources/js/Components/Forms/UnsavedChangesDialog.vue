<script setup lang="ts">
/**
 * Confirmation for an in-app navigation that would discard a dirty form. The
 * navigation logic lives in `lib/leave-guard.ts`.
 */
import { computed } from 'vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import type { NavigationGuard } from '@/lib/leave-guard';

const { guard } = defineProps<{ guard: NavigationGuard }>();

const open = computed(() => guard.pendingUrl.value !== null);
</script>

<template>
    <CrudDialog
        :open="open"
        title="Discard changes?"
        description="This form has unsaved changes. Leaving now will discard them."
        confirm-label="Discard changes"
        confirm-variant="destructive"
        @update:open="(next) => !next && guard.cancelLeave()"
        @confirm="guard.confirmLeave()"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">
            Stay on this page to keep editing, or discard the draft and continue.
        </p>
    </CrudDialog>
</template>
