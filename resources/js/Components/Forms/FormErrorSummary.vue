<script setup lang="ts">
/**
 * Lists every form error, announced once, with a button that focuses the
 * offending control.
 *
 * The block focuses itself after a submit that produced errors — including a
 * server 422 that arrives later — and never after a blur validation, which would
 * steal focus from the field the user is tabbing into.
 */
import { computed, nextTick, useTemplateRef, watch } from 'vue';
import { focusFieldByName } from '@/lib/forms';

const {
    errors,
    labels = undefined,
    onFieldFocus = focusFieldByName,
    submitAttempts = 0,
} = defineProps<{
    errors: Readonly<Record<string, string | undefined>>;
    /** Optional field → label map. Falls back to a humanised field name. */
    labels?: Readonly<Record<string, string>>;
    onFieldFocus?: (field: string) => void;
    /** The counter from `useZodForm`. */
    submitAttempts?: number;
}>();

const keys = computed(() => Object.keys(errors));
const container = useTemplateRef('container');
let awaitingServer = false;

const focusSummary = (): void => {
    void nextTick(() => container.value?.focus());
};

const isTextEntry = (element: Element | null): boolean =>
    element?.matches('input, textarea, select, [contenteditable="true"]') ?? false;

watch(
    () => [submitAttempts, keys.value.length] as const,
    ([attempts, count], [previousAttempts, previousCount]) => {
        if (attempts > previousAttempts) {
            awaitingServer = count === 0;

            if (count > 0) {
                focusSummary();
            }

            return;
        }

        if (awaitingServer && previousCount === 0 && count > 0) {
            awaitingServer = false;

            // The user may have moved on to another field while waiting.
            if (!isTextEntry(document.activeElement)) {
                focusSummary();
            }
        }
    },
);

const humanize = (field: string): string =>
    field
        .replace(/[_-]+/g, ' ')
        .replace(/([a-z\d])([A-Z])/g, '$1 $2')
        .replace(/^\w/, (character) => character.toUpperCase());
</script>

<template>
    <div
        v-if="keys.length > 0"
        ref="container"
        role="alert"
        tabindex="-1"
        class="border-aq-danger/40 bg-aq-danger/5 rounded-lg border px-3 py-2.5 text-sm"
    >
        <p class="text-aq-danger-strong font-medium">
            Please fix the following {{ keys.length === 1 ? 'error' : 'errors' }}:
        </p>
        <ul class="mt-1 list-disc space-y-0.5 ps-5">
            <li v-for="field in keys" :key="field" class="text-aq-danger-strong">
                <button
                    type="button"
                    class="hover:text-aq-danger focus-visible:outline-aq-focus text-left underline underline-offset-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                    @click="onFieldFocus(field)"
                >
                    <span class="font-medium">{{ labels?.[field] ?? humanize(field) }}:</span>
                    {{ errors[field] }}
                </button>
            </li>
        </ul>
    </div>
</template>
