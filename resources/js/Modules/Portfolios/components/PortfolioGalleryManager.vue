<script setup lang="ts">
/**
 * The gallery editor of one portfolio. Every change is written as it is made:
 * a move (drag, arrow keys or the earlier/later buttons) is saved behind the new
 * order, chosen images upload at once, and a removal asks first. The first image
 * is the cover.
 */
import { computed, shallowRef } from 'vue';
import { Trash2 } from '@lucide/vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import ImagesDropzone from '@/Components/Forms/ImagesDropzone.vue';
import SortableList from '@/Components/Forms/SortableList.vue';
import ImageLightbox from '@/Components/ImageLightbox.vue';
import ImagePreview from '@/Components/ImagePreview.vue';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { Tag } from '@/Components/ui/tag';
import { usePortfolioGallery, type GalleryItem } from '../composables/usePortfolioGallery';
import { PORTFOLIO_MAX_IMAGE_MB, PORTFOLIO_MAX_IMAGES } from '../schemas/portfolio';

const { portfolioUuid, images } = defineProps<{
    portfolioUuid: string;
    images: Modules.Portfolios.Data.PortfolioImageData[];
}>();

const gallery = usePortfolioGallery(
    () => portfolioUuid,
    () => images,
);
const { items, writing, busy, progress, failure, remaining } = gallery;

const pendingRemoval = shallowRef<GalleryItem | null>(null);
const uploadError = shallowRef<string | undefined>(undefined);

/*
 * The dropzone reports what was just chosen. Nothing is kept: the files go
 * straight to the server, so the field always reads as empty.
 */
const NO_FILES: File[] = [];
const chosen = computed<File[]>({
    get: () => NO_FILES,
    set: (files) => {
        uploadError.value = gallery.upload(files) ?? undefined;
    },
});

const viewing = shallowRef<number | null>(null);
const slides = computed(() =>
    items.value.map((item, index) => ({ url: item.url, alt: `Gallery image ${index + 1}` })),
);

const position = (item: GalleryItem): number => items.value.indexOf(item) + 1;
const itemLabel = (item: GalleryItem): string => `image ${position(item)}`;

const confirmRemoval = (): void => {
    const target = pendingRemoval.value;

    if (target !== null) {
        gallery.remove(target.id, () => {
            pendingRemoval.value = null;
        });
    }
};

const countLabel = computed(() => `${items.value.length} of ${PORTFOLIO_MAX_IMAGES} images`);
const uploading = computed(() => writing.value === 'upload');
const sizeHint = `JPEG, PNG or WebP, up to ${PORTFOLIO_MAX_IMAGE_MB} MB each.`;
</script>

<template>
    <Card>
        <CardHeader>
            <CardTitle class="flex flex-wrap items-center gap-2">
                Gallery
                <Tag variant="outline">{{ countLabel }}</Tag>
            </CardTitle>
            <CardDescription>
                The first image is the cover. Drag an image to a new place, or focus its grip and
                use the arrow keys. On a touch screen, use the arrow buttons. Changes here are saved
                as you make them, apart from the details form.
            </CardDescription>
        </CardHeader>
        <CardContent class="flex flex-col gap-5">
            <!-- While the removal dialog is open it owns the message. -->
            <FormAlert :message="pendingRemoval === null ? failure : null" />

            <SortableList
                :items="items"
                layout="grid"
                :handle="false"
                :disabled="uploading || writing === 'remove'"
                label="Gallery images"
                empty-text="No images yet. Add the first ones below."
                :item-label="itemLabel"
                @update:items="gallery.arrange"
            >
                <template #default="{ item, index }">
                    <ImagePreview
                        :src="item.url"
                        :alt="`Gallery image ${index + 1}`"
                        :view-label="`View image ${index + 1}`"
                        fit="contain"
                        class="cursor-grab active:cursor-grabbing"
                        @view="viewing = index"
                    >
                        <Tag v-if="index === 0" class="bg-surface-0 absolute top-1.5 left-1.5">
                            Cover
                        </Tag>
                        <span
                            class="bg-aq-void/60 text-aq-ink absolute right-1.5 bottom-1.5 rounded-full px-2 py-0.5 text-xs tabular-nums"
                            aria-hidden="true"
                        >
                            {{ index + 1 }}
                        </span>
                    </ImagePreview>
                </template>
                <template #actions="{ item }">
                    <button
                        type="button"
                        class="text-aq-danger-strong hover:bg-aq-danger/10 focus-visible:outline-aq-accent flex size-7 items-center justify-center rounded-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-30 motion-reduce:transition-none"
                        :disabled="busy"
                        :aria-label="`Remove ${itemLabel(item)}`"
                        @click="pendingRemoval = item"
                    >
                        <Trash2 class="size-3.5" aria-hidden="true" />
                    </button>
                </template>
            </SortableList>

            <div
                class="border-surface-200 dark:border-surface-800 flex flex-col gap-3 border-t pt-5"
            >
                <ImagesDropzone
                    v-if="remaining > 0"
                    v-model:files="chosen"
                    label="Add images"
                    name="images"
                    :hint="`${sizeHint} Room for ${remaining} more. They upload as soon as you choose them.`"
                    :max-files="remaining"
                    :error="uploadError"
                    :disabled="busy"
                />
                <p v-else class="text-surface-600 dark:text-surface-300 text-sm">
                    The gallery is full. Remove an image to add another.
                </p>
                <div v-if="uploading" class="flex items-center gap-3" role="status">
                    <progress
                        class="h-2 flex-1"
                        max="100"
                        :value="progress"
                        aria-label="Upload progress"
                    />
                    <span class="text-surface-600 dark:text-surface-300 text-sm tabular-nums">
                        Uploading… {{ Math.round(progress) }}%
                    </span>
                </div>
            </div>
        </CardContent>
    </Card>

    <ImageLightbox v-model:index="viewing" :images="slides" title="Gallery" />

    <CrudDialog
        :open="pendingRemoval !== null"
        title="Remove image?"
        description="The image is deleted from the gallery for good."
        confirm-label="Remove"
        confirm-variant="destructive"
        :loading="writing === 'remove'"
        :error="pendingRemoval === null ? null : failure"
        @update:open="(next) => !next && (pendingRemoval = null)"
        @confirm="confirmRemoval"
    >
        <p v-if="pendingRemoval" class="text-surface-600 dark:text-surface-300 text-sm">
            Image {{ position(pendingRemoval) }} of {{ items.length }}
        </p>
    </CrudDialog>
</template>
