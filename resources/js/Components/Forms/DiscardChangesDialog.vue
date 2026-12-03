<script setup lang="ts">
/** The dirty-close confirmation shared by FormDialog and FormSheet. */
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';

const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ discard: [] }>();
</script>

<template>
    <CrudDialog
        v-model:open="open"
        title="Discard changes?"
        cancel-label="Keep editing"
        confirm-label="Discard"
        confirm-variant="destructive"
        @confirm="emit('discard')"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">
            This form has unsaved changes. Closing it will discard them.
        </p>
    </CrudDialog>
</template>
