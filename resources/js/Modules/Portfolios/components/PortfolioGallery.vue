<script setup lang="ts">
/** The read-only gallery: a grid in the saved order, each image opening the viewer. */
import { computed, shallowRef } from 'vue';
import ImageLightbox from '@/Components/ImageLightbox.vue';
import ImagePreview from '@/Components/ImagePreview.vue';
import { PHOTO_GRID } from '@/lib/photo-grid';

const { images, title } = defineProps<{
    images: Modules.Portfolios.Data.PortfolioImageData[];
    title: string;
}>();

const viewing = shallowRef<number | null>(null);
const slides = computed(() =>
    images.map((image, index) => ({
        url: image.url,
        alt: `${title}, image ${index + 1} of ${images.length}`,
    })),
);
</script>

<template>
    <ul v-if="images.length > 0" :class="PHOTO_GRID" :aria-label="`${title} gallery`">
        <li v-for="(item, index) in images" :key="item.uuid">
            <ImagePreview
                :src="item.url"
                :alt="`${title}, image ${index + 1}`"
                :view-label="`Open image ${index + 1} of ${images.length}`"
                fit="contain"
                @view="viewing = index"
            />
        </li>
    </ul>
    <p v-else class="text-surface-600 dark:text-surface-300 text-sm">
        This portfolio has no images.
    </p>

    <ImageLightbox v-model:index="viewing" :images="slides" :title="title" />
</template>
