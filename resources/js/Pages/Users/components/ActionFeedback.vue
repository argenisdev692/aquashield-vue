<script setup lang="ts">
/**
 * Result of the last action, above the table. The region is always mounted and
 * only its content changes: a live region inserted with its text is missed by
 * some assistive technologies.
 */
import { CircleCheck, CircleX, X } from '@lucide/vue';
import { cn } from '@/lib/utils';
import type { BulkFeedback } from '@/Modules/Users/composables/useUserBulkActions';

defineProps<{ feedback: BulkFeedback | null }>();
const emit = defineEmits<{ dismiss: [] }>();
</script>

<template>
    <div
        :role="feedback?.tone === 'error' ? 'alert' : 'status'"
        :class="
            cn(
                feedback && 'flex items-start gap-3 rounded-xl border px-4 py-3 text-sm',
                feedback?.tone === 'error' &&
                    'border-aq-danger/30 bg-aq-danger/5 text-aq-danger-strong',
                feedback?.tone === 'success' &&
                    'border-aq-success/30 bg-aq-success/5 text-aq-success-strong',
            )
        "
    >
        <template v-if="feedback">
            <component
                :is="feedback.tone === 'error' ? CircleX : CircleCheck"
                class="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
            />
            <p class="min-w-0 flex-1 font-medium">{{ feedback.message }}</p>
            <button
                type="button"
                aria-label="Dismiss message"
                class="grid size-6 shrink-0 place-items-center rounded-md opacity-70 transition-opacity duration-150 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                @click="emit('dismiss')"
            >
                <X class="size-3.5" aria-hidden="true" />
            </button>
        </template>
    </div>
</template>
