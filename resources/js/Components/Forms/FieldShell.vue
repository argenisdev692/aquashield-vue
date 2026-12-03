<script setup lang="ts">
/**
 * Label + control + hint + error with ARIA wiring.
 *
 * Provides ids so FormErrorSummary can link to the control, and hint/error ids
 * referenced through aria-describedby.
 */
import { computed, useId, type HTMLAttributes } from 'vue';
import { cn } from '@/lib/utils';
import FieldMessages from './FieldMessages.vue';

const {
    label,
    name = 'field',
    hint = undefined,
    error = undefined,
    required = false,
    invalid = false,
    id: propId = undefined,
    labelAs = 'label',
    class: className = undefined,
} = defineProps<{
    label: string;
    name?: string;
    hint?: string;
    error?: string;
    required?: boolean;
    invalid?: boolean;
    id?: string;
    /**
     * `group` renders a `<span id>` and exposes `labelledBy`: a `<label for>` is
     * inert on a `contenteditable`, so such a control must be named with
     * `aria-labelledby` instead.
     */
    labelAs?: 'label' | 'group';
    class?: HTMLAttributes['class'];
}>();

defineSlots<{
    default(props: {
        id: string;
        describedBy: string | undefined;
        labelledBy: string | undefined;
        invalid: boolean;
    }): unknown;
}>();

const uid = useId();
const id = computed(() => propId ?? `${name.replace(/[^a-zA-Z0-9_-]/g, '-')}-${uid}`);
const labelId = computed(() => `${id.value}-label`);
const describedBy = computed(() => {
    if (error) {
        return `${id.value}-error`;
    }

    return hint ? `${id.value}-hint` : undefined;
});
</script>

<template>
    <div :class="cn('flex flex-col gap-1.5', className)">
        <component
            :is="labelAs === 'group' ? 'span' : 'label'"
            :id="labelAs === 'group' ? labelId : undefined"
            :for="labelAs === 'group' ? undefined : id"
            class="text-surface-800 dark:text-surface-100 text-sm font-medium"
        >
            {{ label }}
            <template v-if="required">
                <span class="text-aq-danger-strong" aria-hidden="true">*</span>
                <span class="sr-only">(required)</span>
            </template>
        </component>

        <slot
            :id="id"
            :described-by="describedBy"
            :labelled-by="labelAs === 'group' ? labelId : undefined"
            :invalid="invalid || Boolean(error)"
        />

        <FieldMessages :id="id" :hint="hint" :error="error" />
    </div>
</template>
