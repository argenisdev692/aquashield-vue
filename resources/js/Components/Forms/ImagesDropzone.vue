<script setup lang="ts">
/**
 * Multi-image input with previews, reorder and removal. Reorder is a SortableJS
 * drag (mouse and touch) plus left and right buttons for everyone else.
 */
import { computed, shallowRef, useId, useTemplateRef } from 'vue';
import { ArrowLeft, ArrowRight, GripVertical, Image as ImageIcon, X } from '@lucide/vue';
import ImageLightbox from '@/Components/ImageLightbox.vue';
import ImagePreview from '@/Components/ImagePreview.vue';
import { PHOTO_GRID } from '@/lib/photo-grid';
import FieldShell from './FieldShell.vue';
import { isImageFile, useFilePreviews } from './useFilePreviews';
import { useSortableReorder } from './useSortableReorder';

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
const previewList = useTemplateRef<HTMLElement>('previewList');
const announcement = shallowRef('');
const viewing = shallowRef<number | null>(null);
const slides = computed(() => previews.value.map(({ url, file }) => ({ url, alt: file.name })));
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

useSortableReorder(previewList, files, {
    onMove: (from, to) => {
        const file = previews.value[from]?.file;
        const target = previews.value[to]?.file;

        if (file !== undefined && target !== undefined) {
            moveTo(file, files.value.indexOf(target));
        }
    },
    disabled: () => disabled,
});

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
                ref="previewList"
                :class="PHOTO_GRID"
                :aria-label="`${label} images`"
            >
                <li
                    v-for="(preview, index) in previews"
                    :key="preview.url"
                    data-sortable-item
                    class="border-aq-shell-line relative overflow-hidden rounded-lg border"
                >
                    <ImagePreview
                        :src="preview.url"
                        :alt="`Preview ${index + 1}`"
                        :view-label="`View ${preview.file.name}`"
                        fit="contain"
                        class="cursor-grab rounded-none active:cursor-grabbing"
                        button-class="right-auto left-1.5"
                        @view="viewing = index"
                    />
                    <GripVertical
                        class="text-aq-ink pointer-events-none absolute top-2 left-1/2 size-5 -translate-x-1/2 drop-shadow-sm"
                        aria-hidden="true"
                    />
                    <button
                        type="button"
                        data-sortable-controls
                        :disabled="disabled"
                        :aria-label="`Remove ${preview.file.name}`"
                        class="bg-aq-danger text-aq-void hover:bg-aq-danger/80 focus-visible:outline-aq-accent absolute top-1 right-1 flex size-6 items-center justify-center rounded-full transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50"
                        @click="remove(preview.file)"
                    >
                        <X class="size-3" aria-hidden="true" />
                    </button>
                    <div
                        data-sortable-controls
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

    <ImageLightbox v-model:index="viewing" :images="slides" :title="label" />
</template>
