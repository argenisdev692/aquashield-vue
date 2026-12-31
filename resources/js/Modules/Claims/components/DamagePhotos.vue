<script setup lang="ts">
/** The photos of the affected areas, as the scope sheet holds them. */
import { computed, shallowRef } from 'vue';
import ImageLightbox from '@/Components/ImageLightbox.vue';
import ImagePreview from '@/Components/ImagePreview.vue';
import { PHOTO_GRID } from '@/lib/photo-grid';

const { photos } = defineProps<{ photos: readonly string[] }>();

const viewing = shallowRef<number | null>(null);
const slides = computed(() => photos.map((url, index) => ({ url, alt: `Damage ${index + 1}` })));
</script>

<template>
    <ul :class="PHOTO_GRID">
        <li v-for="(photo, index) in photos" :key="photo">
            <ImagePreview
                :src="photo"
                :alt="`Damage ${index + 1}`"
                :view-label="`View damage photo ${index + 1}`"
                @view="viewing = index"
            />
        </li>
    </ul>

    <ImageLightbox v-model:index="viewing" :images="slides" title="Damage photos" />
</template>
