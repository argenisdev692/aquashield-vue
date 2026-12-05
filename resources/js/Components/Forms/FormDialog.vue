<script setup lang="ts">
/**
 * Form-aware dialog: owns the `<form>`, the action row and the dirty-close
 * guard. The page owns the schema, the fields and the Inertia call.
 */
import type { HTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';
import { Dialog, DialogContent } from '@/Components/ui/dialog';
import DiscardChangesDialog from './DiscardChangesDialog.vue';
import FormBody from './FormBody.vue';
import { useDirtyClose } from './useDirtyClose';

const {
    title,
    description = undefined,
    errors = undefined,
    processing = false,
    isDirty = false,
    submitAttempts = 0,
    submitLabel = undefined,
    cancelLabel = undefined,
    guardDirty = true,
    submitDisabled = false,
    destructive = false,
    failure = null,
    contentClass = undefined,
} = defineProps<{
    title: string;
    description?: string;
    errors?: Readonly<Record<string, string | undefined>>;
    processing?: boolean;
    isDirty?: boolean;
    submitAttempts?: number;
    submitLabel?: string;
    cancelLabel?: string;
    guardDirty?: boolean;
    submitDisabled?: boolean;
    destructive?: boolean;
    failure?: string | null;
    /** Width override for a longer form; defaults to `sm:max-w-lg`. */
    contentClass?: HTMLAttributes['class'];
}>();

const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ submit: [] }>();

const { confirmOpen, requestClose, discard } = useDirtyClose({
    processing: () => processing,
    isDirty: () => guardDirty && isDirty,
    close: () => {
        open.value = false;
    },
});
</script>

<template>
    <Dialog :open="open" @update:open="(next) => (next ? (open = true) : requestClose())">
        <DialogContent
            :class="cn('sm:max-w-lg', contentClass)"
            :show-close-button="!processing"
            v-bind="description ? {} : { 'aria-describedby': undefined }"
        >
            <FormBody
                :title="title"
                :description="description"
                :errors="errors"
                :processing="processing"
                :submit-attempts="submitAttempts"
                :submit-label="submitLabel"
                :cancel-label="cancelLabel"
                :submit-disabled="submitDisabled"
                :destructive="destructive"
                :failure="failure"
                @submit="emit('submit')"
                @cancel="requestClose"
            >
                <slot />
            </FormBody>
        </DialogContent>
    </Dialog>

    <DiscardChangesDialog v-model:open="confirmOpen" @discard="discard" />
</template>
