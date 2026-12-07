<script setup lang="ts">
/**
 * Multi-image input with previews, reorder and removal. Reorder is native drag
 * plus left and right buttons, so touch and keyboard users get the same move.
 */
import { computed, shallowRef, useId } from 'vue';
import { ArrowLeft, ArrowRight, GripVertical, Image as ImageIcon, X } from '@lucide/vue';
import FieldShell from './FieldShell.vue';
import { isImageFile, useFilePreviews } from './useFilePreviews';

const {
    label,
    name,
    error = undefined,
    hint = undefined,
    required = false,
    disabled = false,
    maxFiles = undefined,
} = defineProps<{
    label: string;
    name: string;
    error?: string;
    hint?: string;
    required?: boolean;
    disabled?: boolean;
    maxFiles?: number;
}>();

const files = defineModel<File[]>('files', { required: true });
const emit = defineEmits<{ blur: [] }>();

const id = `${name.replace(/[^a-zA-Z0-9_-]/g, '-')}-${useId()}`;
const previews = useFilePreviews(files);
const dragged = shallowRef<File | null>(null);
const announcement = shallowRef('');
const full = computed(() => maxFiles !== undefined && files.value.length >= maxFiles);

const signature = (file: File): string => `${file.name}|${file.size}|${file.lastModified}`;

const onChange = (event: Event): void => {
    const input = event.target as HTMLInputElement;
    const seen = new Set(files.value.map(signature));
    const additions = Array.from(input.files ?? []).filter((file) => {
        if (!isImageFile(file) || seen.has(signature(file))) {
            return false;
        }

        seen.add(signature(file));

        return true;
    });
    const room =
        maxFiles === undefined ? additions.length : Math.max(0, maxFiles - files.value.length);

    files.value = [...files.value, ...additions.slice(0, room)];
    input.value = '';
};

const moveTo = (file: File, to: number): void => {
    const from = files.value.indexOf(file);

    if (from === -1 || to < 0 || to >= files.value.length || from === to) {
        return;
    }

    const next = [...files.value];
    next.splice(from, 1);
    next.splice(to, 0, file);
    files.value = next;
    announcement.value = `Moved ${file.name} to position ${to + 1}.`;
};

const moveBy = (file: File, step: -1 | 1): void => {
    moveTo(file, files.value.indexOf(file) + step);
};

const remove = (file: File): void => {
    files.value = files.value.filter((entry) => entry !== file);
};

const onDragStart = (event: DragEvent, file: File): void => {
    dragged.value = file;

    if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', file.name);
    }
};

/* Both `dragenter` and `dragover` must be cancelled for the tile to accept a drop. */
const onDragOver = (event: DragEvent): void => {
    if (!disabled && dragged.value !== null) {
        event.preventDefault();

        if (event.dataTransfer) {
            event.dataTransfer.dropEffect = 'move';
        }
    }
};

const onDrop = (event: DragEvent, target: File): void => {
    event.preventDefault();

    if (dragged.value !== null) {
        moveTo(dragged.value, files.value.indexOf(target));
    }

    dragged.value = null;
};

const MOVE_CLASS =
    'text-aq-ink hover:bg-aq-void/40 focus-visible:outline-aq-accent flex size-6 items-center justify-center rounded-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-30';
</script>

<template>
    <FieldShell
        :id="id"
        v-slot="{ describedBy, invalid }"
        :label="label"
        :name="name"
        :error="error"
        :hint="hint"
        :required="required"
    >
        <div class="flex flex-col gap-3">
            <div
                class="border-surface-300 hover:border-aq-accent focus-within:outline-aq-focus dark:border-surface-700 rounded-lg border-2 border-dashed p-3 text-center transition-colors focus-within:outline-2 focus-within:outline-offset-2"
            >
                <input
                    :id="id"
                    :name="name"
                    type="file"
                    accept="image/*"
                    multiple
                    class="sr-only"
                    :disabled="disabled || full"
                    :aria-describedby="describedBy"
                    :aria-invalid="invalid || undefined"
                    @change="onChange"
                    @blur="emit('blur')"
                />
                <label :for="id" class="flex cursor-pointer flex-col items-center gap-2">
                    <ImageIcon class="size-6" aria-hidden="true" />
                    <span class="text-aq-ink-soft text-xs font-medium">
                        {{ full ? 'Maximum images reached' : 'Add images' }}
                    </span>
                </label>
            </div>

            <ul
                v-if="previews.length > 0"
                class="flex flex-wrap gap-2"
                :aria-label="`${label} images`"
            >
                <li
                    v-for="(preview, index) in previews"
                    :key="preview.url"
                    :draggable="!disabled"
                    class="border-aq-shell-line bg-surface-100 dark:bg-surface-800 relative size-24 cursor-grab overflow-hidden rounded-lg border active:cursor-grabbing"
                    @dragstart="onDragStart($event, preview.file)"
                    @dragenter="onDragOver"
                    @dragover="onDragOver"
                    @drop="onDrop($event, preview.file)"
                    @dragend="dragged = null"
                >
                    <img
                        :src="preview.url"
                        :alt="`Preview ${index + 1}`"
                        draggable="false"
                        class="size-full object-contain select-none"
                    />
                    <GripVertical
                        class="text-aq-ink pointer-events-none absolute top-1 left-1 size-4 drop-shadow-sm"
                        aria-hidden="true"
                    />
                    <button
                        type="button"
                        :disabled="disabled"
                        :aria-label="`Remove ${preview.file.name}`"
                        class="bg-aq-danger text-aq-void hover:bg-aq-danger/80 focus-visible:outline-aq-accent absolute top-1 right-1 flex size-6 items-center justify-center rounded-full transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50"
                        @click="remove(preview.file)"
                    >
                        <X class="size-3" aria-hidden="true" />
                    </button>
                    <div
                        class="bg-aq-void/55 absolute inset-x-0 bottom-0 flex items-center justify-between px-1 py-0.5"
                    >
                        <button
                            type="button"
                            :class="MOVE_CLASS"
                            :disabled="disabled || index === 0"
                            :aria-label="`Move ${preview.file.name} left`"
                            @click="moveBy(preview.file, -1)"
                        >
                            <ArrowLeft class="size-3.5" aria-hidden="true" />
                        </button>
                        <button
                            type="button"
                            :class="MOVE_CLASS"
                            :disabled="disabled || index === previews.length - 1"
                            :aria-label="`Move ${preview.file.name} right`"
                            @click="moveBy(preview.file, 1)"
                        >
                            <ArrowRight class="size-3.5" aria-hidden="true" />
                        </button>
                    </div>
                </li>
            </ul>

            <p class="sr-only" aria-live="polite">{{ announcement }}</p>
        </div>
    </FieldShell>
</template>
