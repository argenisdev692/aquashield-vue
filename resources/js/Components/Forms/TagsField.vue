<script setup lang="ts">
/**
 * Free-form `string[]` input. Enter or comma commits, Backspace on an empty
 * draft removes the last tag, a pasted list commits every entry. Duplicates are
 * case-insensitive because tags are looked up, not displayed verbatim.
 */
import { computed, shallowRef, useTemplateRef } from 'vue';
import { X } from '@lucide/vue';
import { cn } from '@/lib/utils';
import FieldShell from './FieldShell.vue';

const {
    label,
    name,
    error = undefined,
    hint = undefined,
    required = false,
    disabled = false,
    placeholder = 'Add a tag and press Enter',
    maxTags = undefined,
} = defineProps<{
    label: string;
    name: string;
    error?: string;
    hint?: string;
    required?: boolean;
    disabled?: boolean;
    placeholder?: string;
    maxTags?: number;
}>();

const model = defineModel<string[]>({ required: true });
const emit = defineEmits<{ blur: [] }>();

const draft = shallowRef('');
const input = useTemplateRef('input');
const atLimit = computed(() => maxTags !== undefined && model.value.length >= maxTags);

const addTags = (raw: string): void => {
    const candidates = raw
        .split(/[,\n]/)
        .map((entry) => entry.trim())
        .filter((entry) => entry !== '');

    if (candidates.length === 0) {
        draft.value = '';

        return;
    }

    const seen = new Set(model.value.map((tag) => tag.toLowerCase()));
    const next = [...model.value];

    for (const candidate of candidates) {
        const key = candidate.toLowerCase();

        if (seen.has(key)) {
            continue;
        }

        if (maxTags !== undefined && next.length >= maxTags) {
            break;
        }

        seen.add(key);
        next.push(candidate);
    }

    if (next.length !== model.value.length) {
        model.value = next;
    }

    draft.value = '';
};

const removeTag = (index: number): void => {
    model.value = model.value.filter((_, current) => current !== index);
    input.value?.focus();
};

const onKeydown = (event: KeyboardEvent): void => {
    if (event.isComposing) {
        return;
    }

    if (event.key === 'Enter' || event.key === ',') {
        event.preventDefault();
        addTags(draft.value);
    } else if (event.key === 'Backspace' && draft.value === '' && model.value.length > 0) {
        event.preventDefault();
        removeTag(model.value.length - 1);
    }
};

const onPaste = (event: ClipboardEvent): void => {
    const text = event.clipboardData?.getData('text') ?? '';

    if (/[,\n]/.test(text)) {
        event.preventDefault();
        addTags(text);
    }
};

const onBlur = (): void => {
    if (draft.value.trim() !== '') {
        addTags(draft.value);
    }

    emit('blur');
};
</script>

<template>
    <FieldShell
        v-slot="{ id, describedBy, invalid }"
        :label="label"
        :name="name"
        :error="error"
        :hint="hint"
        :required="required"
    >
        <div
            :class="
                cn(
                    'border-surface-300 bg-surface-0 focus-within:border-primary dark:border-surface-700 dark:bg-surface-950 flex min-h-10 w-full flex-wrap items-center gap-1.5 rounded-md border px-2 py-1.5 transition-colors',
                    error && 'border-aq-danger',
                    disabled && 'bg-surface-200 dark:bg-surface-700 cursor-not-allowed opacity-60',
                )
            "
            @click.self="input?.focus()"
        >
            <span
                v-for="(tag, index) in model"
                :key="tag"
                class="bg-aq-elevated text-aq-ink-soft inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium"
            >
                <span class="truncate">{{ tag }}</span>
                <button
                    type="button"
                    :disabled="disabled"
                    :aria-label="`Remove ${tag}`"
                    class="hover:bg-surface-0/15 focus-visible:outline-aq-accent rounded-full p-0.5 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none"
                    @click="removeTag(index)"
                >
                    <X class="size-3" aria-hidden="true" />
                </button>
            </span>

            <input
                :id="id"
                ref="input"
                v-model="draft"
                :name="name"
                type="text"
                :disabled="disabled || atLimit"
                :placeholder="atLimit ? 'Maximum tags reached' : placeholder"
                :aria-invalid="invalid || undefined"
                :aria-describedby="describedBy"
                class="text-surface-700 placeholder:text-surface-500 dark:text-surface-0 h-7 min-w-24 flex-1 bg-transparent px-1 text-sm outline-none"
                @keydown="onKeydown"
                @input="draft.includes(',') && addTags(draft)"
                @paste="onPaste"
                @blur="onBlur"
            />
        </div>
    </FieldShell>
</template>
