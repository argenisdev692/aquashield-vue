<script setup lang="ts">
/**
 * Avatar picker with a crop step. The file reaches the form only after the crop
 * is confirmed: a square JPEG capped at `outputSize`, so an 8 MP phone photo
 * never reaches the upload endpoint.
 *
 * Cropper.js is loaded when the dialog first opens; its elements style their
 * shadow roots through constructable stylesheets, which CSP does not block. The image is panned and
 * zoomed under a fixed square selection, by pointer, arrow keys or slider.
 */
import { computed, nextTick, onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue';
import { ImagePlus, RotateCcw, Trash2 } from '@lucide/vue';
import type Cropper from 'cropperjs';
import { Avatar, AvatarFallback, AvatarImage } from '@/Components/ui/avatar';
import { Button } from '@/Components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/Components/ui/dialog';
import FieldShell from './FieldShell.vue';
import { useFilePreviews } from './useFilePreviews';

const {
    label,
    name,
    currentUrl = null,
    fallback = '?',
    shape = 'circle',
    outputSize = 512,
    maxSizeMb = 5,
    error = undefined,
    hint = undefined,
    required = false,
    disabled = false,
} = defineProps<{
    label: string;
    name: string;
    currentUrl?: string | null;
    fallback?: string;
    shape?: 'circle' | 'square';
    outputSize?: number;
    maxSizeMb?: number;
    error?: string;
    hint?: string;
    required?: boolean;
    disabled?: boolean;
}>();

const model = defineModel<File | null>({ required: true });
/*
 * `remove` is separate from the model: with a saved photo the model is already
 * null, so clearing it announces nothing.
 */
const emit = defineEmits<{ blur: []; remove: [] }>();

const ACCEPTED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

const TEMPLATE = `<cropper-canvas style="height:18rem;width:18rem" background>
    <cropper-image rotatable scalable translatable initial-center-size="cover"></cropper-image>
    <cropper-shade hidden></cropper-shade>
    <cropper-handle action="move" plain></cropper-handle>
    <cropper-selection initial-coverage="1" aspect-ratio="1" outlined></cropper-selection>
</cropper-canvas>`;

const fileInput = useTemplateRef('fileInput');
const stage = useTemplateRef('stage');

const previews = useFilePreviews(computed(() => (model.value ? [model.value] : [])));
const avatarSrc = computed(() => previews.value[0]?.url ?? currentUrl);

const cropOpen = shallowRef(false);
const cropError = shallowRef<string | null>(null);
const working = shallowRef(false);
const ready = shallowRef(false);
const zoom = shallowRef(1);

let cropper: Cropper | null = null;
let sourceUrl: string | null = null;
let sourceName = 'avatar.jpg';
/** Bumped on every open and close, so a late async step can tell it is stale. */
let session = 0;

const teardown = (): void => {
    session += 1;
    cropper = null;
    ready.value = false;
    stage.value?.replaceChildren();

    if (sourceUrl !== null) {
        URL.revokeObjectURL(sourceUrl);
        sourceUrl = null;
    }
};

onBeforeUnmount(teardown);

const mountCropper = async (): Promise<void> => {
    const current = session;
    const { default: CropperClass } = await import('cropperjs');
    await nextTick();

    if (current !== session || stage.value === null || sourceUrl === null) {
        return;
    }

    const image = new Image();
    image.src = sourceUrl;
    image.alt = 'Selected image';
    stage.value.replaceChildren(image);
    cropper = new CropperClass(image, { container: stage.value, template: TEMPLATE });
    zoom.value = 1;
    ready.value = true;
};

const selectFile = (file: File | undefined): void => {
    cropError.value = null;

    if (!file) {
        return;
    }

    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
        cropError.value = 'Choose a PNG, JPEG or WebP image.';

        return;
    }

    if (file.size > maxSizeMb * 1024 * 1024) {
        cropError.value = `The image must be smaller than ${maxSizeMb} MB.`;

        return;
    }

    teardown();
    sourceUrl = URL.createObjectURL(file);
    sourceName = file.name;
    cropOpen.value = true;

    mountCropper().catch(() => {
        cropError.value = 'The selected image could not be read.';
    });
};

const onFileChange = (event: Event): void => {
    const input = event.target as HTMLInputElement;
    selectFile(input.files?.[0]);
    input.value = '';
};

const closeCrop = (force = false): void => {
    if (working.value && !force) {
        return;
    }

    cropOpen.value = false;
    cropError.value = null;
    teardown();
};

// `$zoom` takes a relative step, so convert from the slider's absolute value.
watch(zoom, (next, previous) => {
    const factor = next / previous;

    if (ready.value && factor !== 1) {
        cropper?.getCropperImage()?.$zoom(factor > 1 ? factor - 1 : 1 - 1 / factor);
    }
});

const PAN_STEP = 10;
const PAN_KEYS: Readonly<Record<string, [number, number]>> = {
    ArrowLeft: [-PAN_STEP, 0],
    ArrowRight: [PAN_STEP, 0],
    ArrowUp: [0, -PAN_STEP],
    ArrowDown: [0, PAN_STEP],
};

const onStageKeydown = (event: KeyboardEvent): void => {
    const move = PAN_KEYS[event.key];

    if (move) {
        event.preventDefault();
        cropper?.getCropperImage()?.$move(...move);
    }
};

const resetCrop = (): void => {
    cropError.value = null;
    zoom.value = 1;
    cropper?.getCropperImage()?.$resetTransform().$center('cover');
};

const confirmCrop = async (): Promise<void> => {
    const selection = cropper?.getCropperSelection();

    if (!selection || working.value) {
        return;
    }

    const current = session;
    working.value = true;
    cropError.value = null;

    try {
        const canvas = await selection.$toCanvas({ width: outputSize, height: outputSize });
        const blob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob(resolve, 'image/jpeg', 0.9),
        );

        if (current !== session) {
            return;
        }

        if (!blob) {
            throw new Error('The cropped image could not be created.');
        }

        model.value = new File([blob], `${sourceName.replace(/\.[^.]+$/, '')}.jpg`, {
            type: 'image/jpeg',
        });
        emit('blur');
        closeCrop(true);
    } catch (cause) {
        cropError.value =
            cause instanceof Error ? cause.message : 'The image could not be cropped.';
    } finally {
        working.value = false;
    }
};

const remove = (): void => {
    model.value = null;
    emit('remove');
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
        <input
            :id="id"
            ref="fileInput"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            class="sr-only"
            tabindex="-1"
            :disabled="disabled"
            :aria-invalid="invalid || undefined"
            :aria-describedby="describedBy"
            @change="onFileChange"
        />

        <div
            class="border-surface-200 dark:border-surface-700 flex flex-wrap items-center gap-4 rounded-xl border p-3"
        >
            <Avatar class="size-16">
                <AvatarImage v-if="avatarSrc" :src="avatarSrc" />
                <AvatarFallback>{{ fallback }}</AvatarFallback>
            </Avatar>
            <div class="flex min-w-0 flex-1 flex-wrap gap-2">
                <Button
                    variant="outline"
                    size="sm"
                    :data-field="name"
                    :disabled="disabled || working"
                    @click="fileInput?.click()"
                >
                    <ImagePlus class="mr-2 size-4" aria-hidden="true" />
                    Choose image
                </Button>
                <Button
                    v-if="model || currentUrl"
                    variant="outline"
                    size="sm"
                    :disabled="disabled || working"
                    @click="remove"
                >
                    <Trash2 class="mr-2 size-4" aria-hidden="true" />
                    Remove
                </Button>
            </div>
        </div>

        <p
            v-if="cropError && !cropOpen"
            role="alert"
            class="text-aq-danger-strong text-xs font-medium"
        >
            {{ cropError }}
        </p>

        <Dialog :open="cropOpen" @update:open="(next) => !next && closeCrop()">
            <DialogContent class="sm:max-w-lg" :show-close-button="!working">
                <div class="flex flex-col gap-1.5">
                    <DialogTitle>Crop avatar</DialogTitle>
                    <DialogDescription>
                        Drag the image or use the arrow keys, then zoom until the face is centred.
                    </DialogDescription>
                </div>

                <div class="relative mx-auto size-72 overflow-hidden rounded-xl">
                    <div
                        ref="stage"
                        tabindex="0"
                        role="group"
                        aria-label="Crop area. Arrow keys move the image."
                        class="bg-surface-950 focus-visible:outline-aq-focus size-72 transition-[outline-color] duration-150 focus-visible:outline-2 motion-reduce:transition-none"
                        @keydown="onStageKeydown"
                    />
                    <div
                        v-if="shape === 'circle'"
                        class="border-surface-0/80 pointer-events-none absolute inset-0 rounded-full border-2"
                        aria-hidden="true"
                    />
                </div>

                <label
                    class="text-surface-600 dark:text-surface-300 flex items-center gap-3 text-sm"
                >
                    Zoom
                    <input
                        v-model.number="zoom"
                        type="range"
                        min="1"
                        max="3"
                        step="0.01"
                        class="accent-aq-accent h-8 flex-1"
                        :disabled="!ready"
                    />
                </label>

                <p v-if="cropError" role="alert" class="text-aq-danger-strong text-sm font-medium">
                    {{ cropError }}
                </p>

                <div class="flex items-center justify-between gap-2">
                    <Button variant="ghost" :disabled="working || !ready" @click="resetCrop">
                        <RotateCcw class="mr-2 size-4" aria-hidden="true" />
                        Reset
                    </Button>
                    <div class="flex gap-2">
                        <Button variant="outline" :disabled="working" @click="closeCrop()">
                            Cancel
                        </Button>
                        <Button :disabled="working || !ready" @click="confirmCrop">
                            {{ working ? 'Cropping…' : 'Use image' }}
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    </FieldShell>
</template>
