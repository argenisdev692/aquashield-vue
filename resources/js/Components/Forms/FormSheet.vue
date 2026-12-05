<script setup lang="ts">
/**
 * Form-aware side sheet: owns the `<form>`, the action row and the dirty-close
 * guard. The page owns the schema, the fields and the Inertia call.
 */
import { Sheet, SheetContent } from '@/Components/ui/sheet';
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
    <Sheet :open="open" @update:open="(next) => (next ? (open = true) : requestClose())">
        <SheetContent
            side="right"
            class="w-full sm:max-w-lg"
            :show-close-button="!processing"
            v-bind="description ? {} : { 'aria-describedby': undefined }"
        >
            <FormBody
                class="flex-1 p-4"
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
        </SheetContent>
    </Sheet>

    <DiscardChangesDialog v-model:open="confirmOpen" @discard="discard" />
</template>
