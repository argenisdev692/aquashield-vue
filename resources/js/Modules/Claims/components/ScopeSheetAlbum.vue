<script setup lang="ts">
/**
 * One ordered set of photos: upload, arrange and remove. The first photo of the
 * first album is the cover of the PDF, so the order is the user's to set.
 */
import { computed, shallowRef, useId } from 'vue';
import { router } from '@inertiajs/vue3';
import { CloudUpload, LoaderCircle, X } from '@lucide/vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import SortableList from '@/Components/Forms/SortableList.vue';
import { isImageFile } from '@/Components/Forms/useFilePreviews';
import ImageLightbox from '@/Components/ImageLightbox.vue';
import ImagePreview from '@/Components/ImagePreview.vue';
import { PHOTO_GRID } from '@/lib/photo-grid';
import { cn } from '@/lib/utils';
import type { ScopeSheetWrites } from '../composables/useScopeSheet';

type Photo = Modules.ScopeSheets.Data.ScopeSheetPhotoData;

const { name, photos, max, batch, url, writes, canEdit } = defineProps<{
    /** Names the album in its labels, for example "Front of the house". */
    name: string;
    photos: Photo[];
    max: number;
    /** The most files one upload may carry. */
    batch: number;
    /** Where the album is written: POST adds, PUT `/order` arranges, DELETE `/{uuid}` removes. */
    url: string;
    writes: ScopeSheetWrites;
    canEdit: boolean;
}>();

const { busy: writing, failure: writeFailure } = writes;
const inputId = useId();
const order = shallowRef<readonly string[] | null>(null);
const removing = shallowRef<string | null>(null);
const skipped = shallowRef<string | null>(null);
const dragging = shallowRef(false);

/* The arrangement on its way to the server, or the server's own. */
const items = computed(() => {
    const arranged =
        order.value === null
            ? photos
            : order.value.flatMap((uuid) => photos.find((photo) => photo.uuid === uuid) ?? []);

    return arranged.map((photo) => ({ id: photo.uuid, url: photo.url }));
});
const viewing = shallowRef<number | null>(null);
const slides = computed(() =>
    items.value.map((item, index) => ({ url: item.url, alt: `${name} ${index + 1}` })),
);
const remaining = computed(() => Math.max(0, max - photos.length));
const busy = computed(() => writing.value !== null);
const uploading = computed(() => writing.value === url);
const failure = computed(() =>
    writeFailure.value?.section === url ? writeFailure.value.message : null,
);

const add = (chosen: File[]): void => {
    const room = Math.min(remaining.value, batch);
    skipped.value =
        chosen.length > room
            ? `Only ${room} ${room === 1 ? 'photo was' : 'photos were'} added: ${
                  room === remaining.value ? 'the section is full' : 'add the rest next'
              }.`
            : null;
    writes.upload(url, url, chosen.slice(0, room));
};

const arrange = (next: ReadonlyArray<{ id: string }>): void => {
    const uuids = next.map((item) => item.id);
    const started = writes.run(
        url,
        (options) => router.put(`${url}/order`, { uuids }, options),
        undefined,
        // Saved: the props carry this order. Refused: show the server's.
        () => {
            order.value = null;
        },
    );

    if (started) {
        order.value = uuids;
    }
};

const onDrop = (event: DragEvent): void => {
    dragging.value = false;

    if (!busy.value) {
        add(Array.from(event.dataTransfer?.files ?? []).filter(isImageFile));
    }
};

const onChoose = (event: Event): void => {
    const input = event.target as HTMLInputElement;
    add(Array.from(input.files ?? []));
    input.value = '';
};

const remove = (): void => {
    const uuid = removing.value;
    removing.value = null;

    if (uuid !== null) {
        writes.run(url, (options) => router.delete(`${url}/${uuid}`, options));
    }
};

const photoNumber = (id: string): number => items.value.findIndex((item) => item.id === id) + 1;
</script>

<template>
    <template v-if="!canEdit">
        <p v-if="photos.length === 0" class="text-surface-600 dark:text-surface-300 text-sm">
            No photos.
        </p>
        <ul v-else :class="PHOTO_GRID" :aria-label="name">
            <li v-for="(photo, index) in photos" :key="photo.uuid">
                <ImagePreview
                    :src="photo.url"
                    :alt="`${name} ${index + 1}`"
                    :view-label="`View ${name} photo ${index + 1}`"
                    @view="viewing = index"
                />
            </li>
        </ul>
    </template>

    <div v-else class="flex flex-col gap-3">
        <FormAlert :message="failure" />
        <SortableList
            v-if="items.length > 0"
            :items="items"
            layout="grid"
            :handle="false"
            :disabled="busy"
            :label="`${name} photos`"
            :item-label="(item) => `${name} photo ${photoNumber(item.id)}`"
            @update:items="arrange"
        >
            <template #default="{ item, index }">
                <ImagePreview
                    :src="item.url"
                    :alt="`${name} ${index + 1}`"
                    :view-label="`View ${name} photo ${index + 1}`"
                    class="cursor-grab active:cursor-grabbing"
                    @view="viewing = index"
                />
            </template>
            <template #actions="{ item, index }">
                <button
                    type="button"
                    :disabled="busy"
                    :aria-label="`Remove ${name} photo ${index + 1}`"
                    class="text-aq-danger-strong hover:bg-aq-danger/10 focus-visible:outline-aq-focus flex size-7 items-center justify-center rounded-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-30 motion-reduce:transition-none"
                    @click="removing = item.id"
                >
                    <X class="size-3.5" aria-hidden="true" />
                </button>
            </template>
        </SortableList>

        <p v-if="remaining === 0" class="text-surface-600 dark:text-surface-300 text-sm">
            This section is full ({{ max }} of {{ max }}).
        </p>
        <!-- The label and the input cover keyboard and touch; dropping is a shortcut. -->
        <div
            v-else
            :class="
                cn(
                    'border-aq-content-line focus-within:outline-aq-focus hover:border-aq-accent rounded-xl border-2 border-dashed transition-colors duration-150 focus-within:outline-2 focus-within:outline-offset-2 motion-reduce:transition-none',
                    dragging && 'border-aq-accent bg-aq-accent/10',
                )
            "
            @dragover.prevent="dragging = true"
            @dragleave="dragging = false"
            @drop.prevent="onDrop"
        >
            <input
                :id="inputId"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                :multiple="max > 1"
                :disabled="busy"
                class="sr-only"
                @change="onChoose"
            />
            <label
                :for="inputId"
                class="flex cursor-pointer flex-col items-center gap-1 px-4 py-6 text-center"
            >
                <LoaderCircle
                    v-if="uploading"
                    class="text-aq-accent-text size-8 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                />
                <CloudUpload v-else class="text-aq-accent-text size-8" aria-hidden="true" />
                <span class="text-sm font-semibold">
                    {{ uploading ? 'Saving…' : `Add ${name.toLowerCase()} photos` }}
                </span>
                <span class="text-aq-accent-text text-sm font-semibold">
                    Drag and drop, or browse files
                </span>
                <span class="text-surface-600 dark:text-surface-300 text-xs">
                    {{ photos.length }} of {{ max }} · JPEG, PNG or WebP
                </span>
            </label>
        </div>
        <p role="status" :class="skipped === null ? 'sr-only' : 'text-sm'">{{ skipped }}</p>

        <CrudDialog
            :open="removing !== null"
            title="Remove photo?"
            description="The photo is deleted from the scope sheet."
            confirm-label="Remove"
            confirm-variant="destructive"
            :confirm-disabled="busy"
            @update:open="(open) => !open && (removing = null)"
            @confirm="remove"
        />
    </div>

    <ImageLightbox v-model:index="viewing" :images="slides" :title="name" />
</template>
