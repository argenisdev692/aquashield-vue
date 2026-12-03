<script setup lang="ts">
/**
 * Text input with label, hint and error wired. Native input attributes
 * (`autocomplete`, `maxlength`, `readonly`…) fall through to the control.
 */
import { nextTick } from 'vue';
import { cn } from '@/lib/utils';
import { Input } from '@/Components/ui/input';
import { vAutofocus } from '@/lib/autofocus';
import FieldShell from './FieldShell.vue';

defineOptions({ inheritAttrs: false });

const {
    label,
    name,
    error = undefined,
    hint = undefined,
    required = false,
    autofocus = false,
    type = 'text',
    describedBy: extraDescribedBy = undefined,
} = defineProps<{
    label: string;
    name: string;
    error?: string;
    hint?: string;
    required?: boolean;
    autofocus?: boolean;
    type?: 'text' | 'email' | 'password' | 'search' | 'tel' | 'url';
    /** Extra ids merged into `aria-describedby` (a second live message). */
    describedBy?: string;
}>();

const model = defineModel<string>({ required: true });
const emit = defineEmits<{ blur: [] }>();

const joinIds = (...ids: (string | undefined)[]): string | undefined =>
    ids.filter(Boolean).join(' ') || undefined;

/*
 * A parent may reject or filter what was typed (a name drops digits). When the
 * accepted value does not change, nothing re-renders and the input would keep
 * showing the rejected text. Mid-composition (IME, dead keys) is left alone.
 */
const resync = (event: Event): void => {
    if ((event as InputEvent).isComposing) {
        return;
    }

    const input = event.target as HTMLInputElement;
    const typed = input.value;
    // Null on input types without a selection, such as email.
    const caret = input.selectionStart;

    void nextTick(() => {
        if (input.value !== model.value) {
            input.value = model.value;
        }

        // Rewriting the value sends the caret to the end: put it back.
        if (typed !== model.value && caret !== null && document.activeElement === input) {
            const at = Math.max(0, caret - (typed.length - model.value.length));
            input.setSelectionRange(at, at);
        }
    });
};
</script>

<template>
    <FieldShell
        v-slot="{ id, describedBy }"
        :label="label"
        :name="name"
        :error="error"
        :hint="hint"
        :required="required"
    >
        <!-- 16px on touch widths: iOS Safari zooms a focused input under 16px. -->
        <Input
            :id="id"
            v-autofocus="autofocus"
            v-model="model"
            spellcheck="false"
            v-bind="$attrs"
            :name="name"
            :type="type"
            :aria-invalid="error ? true : undefined"
            :aria-required="required || undefined"
            :aria-describedby="joinIds(describedBy, extraDescribedBy)"
            :class="
                cn(
                    'read-only:bg-surface-50 read-only:text-surface-500 dark:read-only:bg-surface-800/60 dark:read-only:text-surface-300 text-base lg:text-sm',
                    error && 'border-aq-danger placeholder:text-aq-danger-strong',
                )
            "
            @input="resync"
            @blur="emit('blur')"
        />
    </FieldShell>
</template>
