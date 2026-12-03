<script setup lang="ts">
/**
 * The shared drop surface for upload fields. A native file input is the control
 * (keyboard-reachable, OS sheet on mobile); the default slot draws the content
 * and receives `dragging`. The server repeats every rule checked here.
 */
import { computed, shallowRef } from 'vue';
import { validateFiles } from '@/lib/files';
import { cn } from '@/lib/utils';
import FieldShell from './FieldShell.vue';

const {
    label,
    name = 'files',
    accept = undefined,
    multiple = false,
    maxFiles = undefined,
    maxSizeMb = 10,
    disabled = false,
    hint = undefined,
    error = undefined,
    required = false,
    actionLabel = 'Choose file',
} = defineProps<{
    label: string;
    name?: string;
    accept?: string;
    multiple?: boolean;
    maxFiles?: number;
    maxSizeMb?: number;
    disabled?: boolean;
    hint?: string;
    error?: string;
    required?: boolean;
    actionLabel?: string;
}>();

const emit = defineEmits<{ files: [files: File[]]; reject: [message: string] }>();
defineSlots<{ default(props: { dragging: boolean }): unknown }>();

const dragging = shallowRef(false);
const localError = shallowRef<string | null>(null);
const message = computed(() => error ?? localError.value ?? undefined);

const acceptFiles = (list: FileList | null | undefined): void => {
    const all = Array.from(list ?? []);
    const selected = multiple ? all : all.slice(0, 1);

    if (disabled || selected.length === 0) {
        return;
    }

    const rejection = validateFiles(selected, {
        accept,
        maxSizeMb,
        maxFiles: multiple ? maxFiles : 1,
    });

    localError.value = rejection;

    if (rejection !== null) {
        emit('reject', rejection);

        return;
    }

    emit('files', selected);
};

const onDragOver = (event: DragEvent): void => {
    event.preventDefault();
    dragging.value = !disabled;
};

const onDrop = (event: DragEvent): void => {
    event.preventDefault();
    dragging.value = false;
    acceptFiles(event.dataTransfer?.files);
};

const onChange = (event: Event): void => {
    const input = event.target as HTMLInputElement;
    acceptFiles(input.files);
    // Re-selecting the same file must fire change.
    input.value = '';
};
</script>

<template>
    <FieldShell
        v-slot="{ id, describedBy, invalid }"
        :label="label"
        :name="name"
        :error="message"
        :hint="hint"
        :required="required"
    >
        <div
            :class="
                cn(
                    'rounded-xl border border-dashed p-3 transition-colors duration-150 motion-reduce:transition-none',
                    dragging ? 'border-primary bg-primary/5' : 'border-content-border',
                    message && 'border-aq-danger/70',
                    disabled && 'opacity-60',
                )
            "
            @dragenter="onDragOver"
            @dragover="onDragOver"
            @dragleave="dragging = false"
            @drop="onDrop"
        >
            <slot :dragging="dragging" />

            <div class="mt-3 flex flex-wrap items-center gap-2">
                <input
                    :id="id"
                    :name="name"
                    type="file"
                    class="peer sr-only"
                    :accept="accept"
                    :multiple="multiple"
                    :disabled="disabled"
                    :aria-describedby="describedBy"
                    :aria-invalid="invalid || undefined"
                    @change="onChange"
                />
                <label
                    :for="id"
                    class="border-content-border bg-surface-0 text-surface-700 hover:bg-surface-100 peer-focus-visible:outline-aq-focus dark:bg-surface-900 dark:text-surface-100 dark:hover:bg-surface-800 inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 motion-reduce:transition-none"
                >
                    {{ actionLabel }}
                </label>
                <span class="text-surface-600 dark:text-surface-300 text-xs">
                    or drag and drop
                </span>
            </div>
        </div>
    </FieldShell>
</template>
