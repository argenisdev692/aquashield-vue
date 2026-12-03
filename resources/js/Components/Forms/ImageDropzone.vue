<script setup lang="ts">
/** Image file input with previews; object URLs follow the file lifecycle. */
import { useId } from 'vue';
import { Image as ImageIcon, X } from '@lucide/vue';
import FieldShell from './FieldShell.vue';
import { useFilePreviews } from './useFilePreviews';

const {
    label,
    name,
    accept = 'image/*',
    error = undefined,
    hint = undefined,
    required = false,
    disabled = false,
    multiple = false,
} = defineProps<{
    label: string;
    name: string;
    /** File-picker hint. The server still validates MIME, size and dimensions. */
    accept?: string;
    error?: string;
    hint?: string;
    required?: boolean;
    disabled?: boolean;
    multiple?: boolean;
}>();

const files = defineModel<File[]>('files', { required: true });
const emit = defineEmits<{ blur: [] }>();

const id = `${name.replace(/[^a-zA-Z0-9_-]/g, '-')}-${useId()}`;
const previews = useFilePreviews(files);

const onChange = (event: Event): void => {
    const input = event.target as HTMLInputElement;
    files.value = Array.from(input.files ?? []);
    input.value = '';
};

const remove = (file: File): void => {
    files.value = files.value.filter((entry) => entry !== file);
};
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
                    :accept="accept"
                    :multiple="multiple"
                    :disabled="disabled"
                    :aria-describedby="describedBy"
                    :aria-invalid="invalid || undefined"
                    class="sr-only"
                    @change="onChange"
                    @blur="emit('blur')"
                />
                <label :for="id" class="flex cursor-pointer flex-col items-center gap-2">
                    <ImageIcon class="size-6" aria-hidden="true" />
                    <span class="text-aq-ink-soft text-xs font-medium">Add images</span>
                </label>
            </div>

            <ul
                v-if="previews.length > 0"
                class="flex flex-wrap gap-2"
                :aria-label="`${label} previews`"
            >
                <li
                    v-for="(preview, index) in previews"
                    :key="preview.url"
                    class="border-aq-shell-line relative size-24 overflow-hidden rounded-lg border"
                >
                    <img
                        :src="preview.url"
                        :alt="`Preview ${index + 1}`"
                        class="size-full object-cover"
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
                </li>
            </ul>
        </div>
    </FieldShell>
</template>
