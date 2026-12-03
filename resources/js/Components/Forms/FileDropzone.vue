<script setup lang="ts">
/**
 * Drag-and-drop file input. `accept`, `maxSizeMb` and `maxFiles` are checked
 * before the files reach the form; a rejection is shown inline and the current
 * selection is left untouched.
 *
 * The browser is not a trust boundary: the server repeats the same rules.
 */
import { computed, shallowRef, useId } from 'vue';
import { Upload } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { validateFiles, type FileSizeLimits } from '@/lib/files';
import FieldShell from './FieldShell.vue';

const {
    label,
    name,
    error = undefined,
    hint = undefined,
    required = false,
    accept = undefined,
    disabled = false,
    multiple = false,
    maxSizeMb = undefined,
    maxSizeMbByType = undefined,
    maxFiles = undefined,
} = defineProps<{
    label: string;
    name: string;
    error?: string;
    hint?: string;
    required?: boolean;
    /** MIME types and/or extensions, e.g. `image/jpeg,.pdf`. */
    accept?: string;
    disabled?: boolean;
    multiple?: boolean;
    /** Per-file ceiling in MB (10 MB = Laravel `max:10240`). */
    maxSizeMb?: number;
    /** Per-category ceiling; overrides `maxSizeMb`. */
    maxSizeMbByType?: FileSizeLimits;
    maxFiles?: number;
}>();

const files = defineModel<File[]>('files', { required: true });
const emit = defineEmits<{ blur: []; reject: [message: string] }>();

const id = `${name.replace(/[^a-zA-Z0-9_-]/g, '-')}-${useId()}`;
const dragging = shallowRef(false);
const localError = shallowRef<string | null>(null);

const signature = (file: File): string => `${file.name}|${file.size}|${file.lastModified}`;

/** Appends in `multiple` mode, deduplicated by name, size and mtime. */
const acceptFiles = (list: FileList | readonly File[] | null | undefined): boolean => {
    const selected = Array.from(list ?? []);

    if (selected.length === 0) {
        return false;
    }

    const existing = multiple ? files.value : [];
    const seen = new Set(existing.map(signature));
    const additions = selected.filter((file) => {
        const key = signature(file);

        if (seen.has(key)) {
            return false;
        }

        seen.add(key);

        return true;
    });

    const combined = multiple ? [...existing, ...additions] : additions.slice(0, 1);
    const rejection = validateFiles(combined, { accept, maxSizeMb, maxSizeMbByType, maxFiles });

    if (rejection !== null) {
        localError.value = rejection;
        emit('reject', rejection);

        return false;
    }

    localError.value = null;
    files.value = combined;

    return true;
};

const onChange = (event: Event): void => {
    const input = event.target as HTMLInputElement;
    acceptFiles(input.files);
    // Re-selecting the same file must fire change.
    input.value = '';
};

const onDragOver = (event: DragEvent): void => {
    if (!disabled) {
        event.preventDefault();
        dragging.value = true;
    }
};

const onDrop = (event: DragEvent): void => {
    event.preventDefault();
    dragging.value = false;

    if (!disabled && acceptFiles(event.dataTransfer?.files)) {
        emit('blur');
    }
};

const limitsHint = computed(() => {
    const parts: string[] = [];

    if (maxSizeMbByType?.image !== undefined) {
        parts.push(`Images ${maxSizeMbByType.image} MB`);
    }

    if (maxSizeMbByType?.pdf !== undefined) {
        parts.push(`PDFs ${maxSizeMbByType.pdf} MB`);
    }

    if (parts.length === 0 && maxSizeMb !== undefined) {
        parts.push(`Up to ${maxSizeMb} MB per file`);
    }

    if (maxFiles !== undefined) {
        parts.push(`${maxFiles} file${maxFiles === 1 ? '' : 's'} max`);
    }

    return parts.join(' · ');
});
</script>

<template>
    <FieldShell
        :id="id"
        v-slot="{ describedBy, invalid }"
        :label="label"
        :name="name"
        :error="error ?? localError ?? undefined"
        :hint="hint"
        :required="required"
    >
        <div
            :class="
                cn(
                    'focus-within:outline-aq-focus rounded-lg border-2 border-dashed p-4 text-center transition-colors focus-within:outline-2 focus-within:outline-offset-2',
                    dragging
                        ? 'border-aq-accent bg-aq-accent/5'
                        : 'border-surface-300 hover:border-aq-accent dark:border-surface-700',
                    disabled && 'opacity-60',
                )
            "
            @dragover="onDragOver"
            @dragleave="dragging = false"
            @drop="onDrop"
        >
            <input
                :id="id"
                :name="name"
                type="file"
                :accept="accept"
                :multiple="multiple"
                :disabled="disabled"
                :aria-describedby="describedBy"
                :aria-invalid="invalid || undefined"
                class="sr-only"
                @change="onChange"
                @blur="emit('blur')"
            />
            <label
                :for="id"
                class="text-surface-600 dark:text-surface-300 flex cursor-pointer flex-col items-center gap-2"
            >
                <Upload class="size-6" aria-hidden="true" />
                <span class="text-sm font-medium">Click to upload or drag and drop</span>
                <span v-if="limitsHint" class="text-surface-500 dark:text-surface-300 text-xs">
                    {{ limitsHint }}
                </span>
                <span
                    v-if="files.length > 0"
                    class="text-surface-500 dark:text-surface-300 text-xs"
                >
                    {{ files.length }} file{{ files.length > 1 ? 's' : '' }} selected
                </span>
            </label>
        </div>
    </FieldShell>
</template>
