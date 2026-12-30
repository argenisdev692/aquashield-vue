<script setup lang="ts">
/**
 * Bottom action bar for long forms: a one-line summary, the dirty/saved state
 * (text plus dot, never colour alone) and the actions. `z-[70]` clears the
 * shell's cursor orb.
 */
import { computed, type HTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';
import { Button } from '@/Components/ui/button';
import AppButton from './AppButton.vue';

const {
    summary,
    isDirty,
    processing,
    submitLabel = 'Save changes',
    cancelLabel = undefined,
    cancelClass = undefined,
    discardable = false,
    discardLabel = 'Discard',
    idleLabel = 'All changes saved',
    idleTone = 'success',
    processingLabel = 'Saving changes…',
    disabled = false,
    allowCleanSubmit = false,
    class: className = undefined,
} = defineProps<{
    summary: string;
    isDirty: boolean;
    processing: boolean;
    submitLabel?: string;
    /** Renders the Cancel button, which emits `cancel`. */
    cancelLabel?: string;
    /** A module's own colour for Cancel; the layout stays the bar's. */
    cancelClass?: string;
    /** Renders the Discard button, which emits `discard`. */
    discardable?: boolean;
    discardLabel?: string;
    idleLabel?: string;
    idleTone?: 'success' | 'neutral';
    processingLabel?: string;
    disabled?: boolean;
    /** Submits a form nobody edited: a prefilled draft that is right as it is. */
    allowCleanSubmit?: boolean;
    class?: HTMLAttributes['class'];
}>();

const emit = defineEmits<{ cancel: []; discard: [] }>();

const status = computed(() => {
    if (processing) {
        return { label: processingLabel, tone: 'bg-aq-accent' };
    }

    if (isDirty) {
        return { label: 'Unsaved changes', tone: 'bg-aq-warning' };
    }

    return {
        label: idleLabel,
        tone: idleTone === 'success' ? 'bg-aq-success' : 'bg-surface-400',
    };
});
</script>

<template>
    <div
        :class="
            cn(
                'border-aq-shell-line bg-surface-0/95 dark:bg-surface-900/95 sticky bottom-0 z-[70] flex flex-col gap-3 rounded-2xl border px-4 py-3 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:justify-between',
                className,
            )
        "
    >
        <div class="min-w-0">
            <p class="text-surface-800 dark:text-surface-100 truncate text-sm font-medium">
                {{ summary }}
            </p>
            <p
                aria-live="polite"
                class="text-surface-600 dark:text-surface-300 mt-0.5 flex items-center gap-2 text-xs"
            >
                <span :class="cn('size-2 shrink-0 rounded-full', status.tone)" aria-hidden="true" />
                {{ status.label }}
            </p>
        </div>

        <div class="flex flex-col gap-2 sm:flex-row">
            <Button
                v-if="discardable"
                variant="outline"
                class="h-11 min-w-28 rounded-md"
                :disabled="!isDirty || processing"
                @click="emit('discard')"
            >
                {{ discardLabel }}
            </Button>
            <Button
                v-if="cancelLabel"
                variant="outline"
                :class="cn('h-11 min-w-28 rounded-md', cancelClass)"
                :disabled="processing"
                @click="emit('cancel')"
            >
                {{ cancelLabel }}
            </Button>
            <AppButton
                type="submit"
                class="min-w-28"
                :loading="processing"
                :disabled="disabled || (!isDirty && !allowCleanSubmit)"
            >
                {{ submitLabel }}
            </AppButton>
        </div>
    </div>
</template>
