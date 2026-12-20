<script setup lang="ts">
/** Small confirmation dialog for table actions. */
import { Button } from '@/Components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/Components/ui/dialog';
import { focusPageIfLost } from '@/lib/route-focus';

const {
    title,
    description = undefined,
    confirmLabel = 'Save',
    loading = false,
    confirmDisabled = false,
    confirmHidden = false,
    cancelLabel = 'Cancel',
    confirmVariant = 'default',
    error = undefined,
    finalFocus = undefined,
} = defineProps<{
    title: string;
    description?: string;
    confirmLabel?: string;
    loading?: boolean;
    confirmDisabled?: boolean;
    /** Hides the confirm control for a dialog that has already succeeded. */
    confirmHidden?: boolean;
    /** Dismissal copy; `Close` once the action can no longer be re-run. */
    cancelLabel?: string;
    confirmVariant?: 'default' | 'destructive';
    /** A failed action, shown inside the dialog where it can be seen. */
    error?: string | null;
    /** Where focus goes on close when the trigger is gone; null keeps the default. */
    finalFocus?: () => HTMLElement | null;
}>();

const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ confirm: [] }>();

// Dismissing mid-request would turn a later 422 into a message nobody sees.
const onOpenChange = (next: boolean): void => {
    if (loading && !next) {
        return;
    }

    open.value = next;
};

const onCloseAutoFocus = (event: Event): void => {
    const target = finalFocus?.();

    if (target) {
        event.preventDefault();
        target.focus();

        return;
    }

    focusPageIfLost();
};
</script>

<template>
    <Dialog :open="open" @update:open="onOpenChange">
        <DialogContent
            class="sm:max-w-md"
            @close-auto-focus="onCloseAutoFocus"
            v-bind="description ? {} : { 'aria-describedby': undefined }"
        >
            <DialogHeader>
                <DialogTitle>{{ title }}</DialogTitle>
                <DialogDescription v-if="description">{{ description }}</DialogDescription>
            </DialogHeader>
            <p
                v-if="error"
                role="alert"
                class="border-aq-danger/40 bg-aq-danger/5 text-aq-danger-strong rounded-lg border px-3 py-2 text-sm"
            >
                {{ error }}
            </p>
            <div><slot /></div>
            <div class="flex justify-end gap-2">
                <Button variant="outline" :disabled="loading" @click="onOpenChange(false)">
                    {{ cancelLabel }}
                </Button>
                <Button
                    v-if="!confirmHidden"
                    :variant="confirmVariant"
                    :disabled="loading || confirmDisabled"
                    :aria-busy="loading || undefined"
                    @click="emit('confirm')"
                >
                    {{ confirmLabel }}
                </Button>
            </div>
        </DialogContent>
    </Dialog>
</template>
