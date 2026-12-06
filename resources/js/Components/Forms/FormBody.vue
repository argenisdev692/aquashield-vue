<script setup lang="ts">
/**
 * Title, scrollable fields and the submit/cancel row.
 *
 * Each field message prints once, under its field. There is no error summary: it
 * repeated every message the fields already show. After a failed submit, focus
 * goes to the first invalid control, or to the `failure` alert for an error no
 * field owns.
 */
import { computed, type HTMLAttributes } from 'vue';
import { useFocusFirstInvalid } from '@/lib/forms';
import { cn } from '@/lib/utils';
import { Button } from '@/Components/ui/button';
import { DialogDescription, DialogTitle } from '@/Components/ui/dialog';
import AppButton from './AppButton.vue';
import FormAlert from './FormAlert.vue';

const {
    title,
    description = undefined,
    errors = undefined,
    processing = false,
    submitAttempts = 0,
    submitLabel = 'Save',
    cancelLabel = 'Cancel',
    submitDisabled = false,
    destructive = false,
    failure = null,
    class: className = undefined,
} = defineProps<{
    title: string;
    description?: string;
    errors?: Readonly<Record<string, string | undefined>>;
    processing?: boolean;
    submitAttempts?: number;
    submitLabel?: string;
    cancelLabel?: string;
    submitDisabled?: boolean;
    destructive?: boolean;
    /** A refused or undelivered write: nothing a single field owns. */
    failure?: string | null;
    class?: HTMLAttributes['class'];
}>();

const emit = defineEmits<{ submit: []; cancel: [] }>();

useFocusFirstInvalid(
    computed(() => submitAttempts),
    computed(() => errors ?? {}),
);
</script>

<template>
    <form
        :class="cn('flex min-h-0 flex-col gap-4', className)"
        novalidate
        @submit.prevent="processing || emit('submit')"
    >
        <div class="flex flex-col gap-2 pr-8">
            <DialogTitle
                class="font-heading text-surface-900 dark:text-surface-0 text-xl leading-tight font-semibold tracking-tight"
            >
                {{ title }}
            </DialogTitle>
            <DialogDescription
                v-if="description"
                class="text-surface-500 dark:text-surface-300 text-sm leading-relaxed"
            >
                {{ description }}
            </DialogDescription>
        </div>

        <FormAlert :message="failure" />

        <div class="max-h-[60vh] space-y-3 overflow-y-auto p-0.5 pr-1">
            <slot />
        </div>

        <div
            class="border-aq-content-line flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end"
        >
            <Button
                variant="outline"
                class="h-11 min-w-28 rounded-md"
                :disabled="processing"
                @click="emit('cancel')"
            >
                {{ cancelLabel }}
            </Button>
            <AppButton
                type="submit"
                :loading="processing"
                :disabled="submitDisabled"
                :class="
                    cn('min-w-28', destructive && 'border-aq-danger bg-aq-danger text-surface-0')
                "
            >
                {{ submitLabel }}
            </AppButton>
        </div>
    </form>
</template>
