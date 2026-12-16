<script setup lang="ts">
/**
 * Segmented one-time-code input.
 *
 * Paste, Backspace and arrow keys are handled so it works without a mouse.
 * Multi-character input (one-time-code autofill) is distributed across the
 * slots, and focusing a filled slot selects its digit. Clearing a slot clears
 * the ones after it: the code has no gaps, so keeping them would shift them. The submitted value is
 * the hidden `name` input, so partial form keys never leak.
 */
import { computed, nextTick, onMounted, useTemplateRef } from 'vue';
import FieldShell from './FieldShell.vue';

const {
    label,
    name,
    error = undefined,
    hint = undefined,
    required = false,
    disabled = false,
    length = 6,
    autofocus = false,
} = defineProps<{
    label: string;
    name: string;
    error?: string;
    hint?: string;
    required?: boolean;
    disabled?: boolean;
    length?: number;
    autofocus?: boolean;
}>();

const model = defineModel<string>({ required: true });
const emit = defineEmits<{ blur: []; complete: [value: string] }>();

const group = useTemplateRef('group');
let completed = '';

const digits = computed(() => {
    const clean = model.value.replace(/\D/g, '');

    return Array.from({ length }, (_, index) => clean[index] ?? '');
});

const slots = (): HTMLInputElement[] =>
    Array.from(group.value?.querySelectorAll<HTMLInputElement>('input[type="text"]') ?? []);

const focusAt = (index: number): void => {
    void nextTick(() => slots()[Math.max(0, Math.min(index, length - 1))]?.focus());
};

const commit = (next: string[]): void => {
    const joined = next.join('');
    model.value = joined;

    if (joined.length < length) {
        completed = '';
    } else if (joined !== completed) {
        completed = joined;
        emit('complete', joined);
    }
};

const write = (index: number, characters: string): void => {
    const next = [...digits.value];

    for (let offset = 0; offset < characters.length && index + offset < length; offset += 1) {
        next[index + offset] = characters[offset] ?? '';
    }

    commit(next);
};

/**
 * `raw` can be one digit (typing), a full code (autofill), or `old + new` when
 * the user types over a filled slot; the new digit wins so correcting a typo
 * does not shift the code.
 */
const distribute = (index: number, event: Event): void => {
    const input = event.target as HTMLInputElement;
    const typed = input.value.replace(/\D/g, '');
    const previous = digits.value[index] ?? '';
    const characters =
        typed.length === 2 && previous !== '' && typed.startsWith(previous)
            ? typed.slice(1)
            : typed;

    if (characters === '') {
        commit(digits.value.slice(0, index));
    } else {
        write(index, characters);
        focusAt(index + characters.length);
    }

    // An unchanged digit does not re-render, so the DOM is resynced by hand.
    void nextTick(() => {
        input.value = digits.value[index] ?? '';
    });
};

const onPaste = (index: number, event: ClipboardEvent): void => {
    event.preventDefault();
    const clean = (event.clipboardData?.getData('text') ?? '').replace(/\D/g, '');
    // A whole code replaces the whole field, wherever the caret was.
    const start = clean.length >= length ? 0 : index;
    const pasted = clean.slice(0, length - start);

    if (pasted !== '') {
        write(start, pasted);
        focusAt(start + pasted.length);
    }
};

const onKeydown = (index: number, event: KeyboardEvent): void => {
    if (event.key === 'Backspace' && digits.value[index] === '' && index > 0) {
        event.preventDefault();
        const next = [...digits.value];
        next[index - 1] = '';
        commit(next);
        focusAt(index - 1);
    } else if (event.key === 'ArrowLeft' && index > 0) {
        event.preventDefault();
        focusAt(index - 1);
    } else if (event.key === 'ArrowRight' && index < length - 1) {
        event.preventDefault();
        focusAt(index + 1);
    }
};

const onFocusOut = (event: FocusEvent): void => {
    if (!group.value?.contains(event.relatedTarget as Node | null)) {
        emit('blur');
    }
};

onMounted(() => {
    if (autofocus) {
        slots()[0]?.focus();
    }
});
</script>

<template>
    <FieldShell
        v-slot="{ id, describedBy, invalid }"
        :label="label"
        :name="name"
        :error="error"
        :hint="hint"
        :required="required"
        class="items-center text-center"
    >
        <div
            ref="group"
            role="group"
            :aria-label="label"
            :aria-describedby="describedBy"
            @focusout="onFocusOut"
        >
            <!-- One row, always: slots shrink instead of wrapping on 360px. -->
            <div class="flex justify-center gap-1.5 sm:gap-2">
                <input
                    v-for="(digit, index) in digits"
                    :id="index === 0 ? id : `${id}-${index}`"
                    :key="index"
                    type="text"
                    inputmode="numeric"
                    :autocomplete="index === 0 ? 'one-time-code' : 'off'"
                    pattern="[0-9]*"
                    :value="digit"
                    :disabled="disabled"
                    :aria-label="`${label} digit ${index + 1} of ${length}`"
                    :aria-invalid="invalid || undefined"
                    :aria-describedby="describedBy"
                    class="border-content-border bg-surface-0 text-surface-700 enabled:focus:border-primary aria-invalid:border-aq-danger disabled:bg-surface-200 dark:bg-surface-950 dark:text-surface-0 dark:disabled:bg-surface-700 h-11 w-9 min-w-0 shrink rounded-md border px-0 text-center font-mono text-lg shadow-(--aq-input-shadow) outline-none sm:w-10"
                    @input="distribute(index, $event)"
                    @focus="($event.target as HTMLInputElement).select()"
                    @paste="onPaste(index, $event)"
                    @keydown="onKeydown(index, $event)"
                />
            </div>
            <input type="hidden" :name="name" :value="model" />
        </div>
    </FieldShell>
</template>
