<script setup lang="ts">
/**
 * The one place a redirect-flashed status or error is shown: an inline region,
 * not a toast. The live region stays mounted and only its content changes, or
 * some screen readers would not announce it. A success closes itself; an error
 * stays until dismissed. Hover or focus holds the countdown.
 */
import { computed, onWatcherCleanup, shallowRef, watch, type HTMLAttributes } from 'vue';
import { usePage } from '@inertiajs/vue3';
import { CircleCheck, CircleX, X } from '@lucide/vue';
import { statusMessage } from '@/lib/auth';
import { cn } from '@/lib/utils';

/** Long enough to read the longest status copy; hover and focus extend it. */
const SUCCESS_DISMISS_MS = 7_000;

const { class: className = undefined } = defineProps<{ class?: HTMLAttributes['class'] }>();

const page = usePage<{ flash?: { status?: string | null; error?: string | null } }>();

const isError = computed(() => (page.props.flash?.error ?? null) !== null);
const message = computed(
    () => page.props.flash?.error ?? statusMessage(page.props.flash?.status ?? null),
);
const dismissed = shallowRef<string | null>(null);
const hovered = shallowRef(false);
const focused = shallowRef(false);

const visible = computed(() => !!message.value && dismissed.value !== message.value);

/** Removing the hovered or focused content does not reliably fire leave events. */
const release = (): void => {
    hovered.value = false;
    focused.value = false;
};

const dismiss = (): void => {
    dismissed.value = message.value;
    release();
};

watch(
    () => page.props.flash,
    () => {
        dismissed.value = null;
        release();
    },
);

watch(
    [() => page.props.flash, visible, isError, hovered, focused],
    () => {
        if (!visible.value || isError.value || hovered.value || focused.value) {
            return;
        }

        const timer = window.setTimeout(dismiss, SUCCESS_DISMISS_MS);
        onWatcherCleanup(() => window.clearTimeout(timer));
    },
    { immediate: true },
);
</script>

<template>
    <div
        :role="isError ? 'alert' : 'status'"
        :aria-live="isError ? 'assertive' : 'polite'"
        aria-atomic="true"
        :class="
            cn(
                'flex items-start gap-3 rounded-xl border px-4 py-3 text-sm',
                !visible && 'border-transparent p-0',
                visible &&
                    (isError
                        ? 'border-aq-danger/30 bg-aq-danger/5 text-aq-danger-strong'
                        : 'border-aq-success/30 bg-aq-success/5 text-aq-success-strong'),
                className,
            )
        "
        @mouseenter="hovered = true"
        @mouseleave="hovered = false"
        @focusin="focused = true"
        @focusout="focused = false"
    >
        <template v-if="visible">
            <CircleX v-if="isError" class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <CircleCheck v-else class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p class="min-w-0 flex-1 font-medium">{{ message }}</p>
            <button
                type="button"
                aria-label="Dismiss message"
                class="grid size-6 shrink-0 place-items-center rounded-md text-current opacity-70 transition-opacity duration-150 hover:opacity-100 motion-reduce:transition-none"
                @click="dismiss"
            >
                <X class="size-3.5" aria-hidden="true" />
            </button>
        </template>
    </div>
</template>
