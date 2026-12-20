<script setup lang="ts">
/** The photos of the affected areas, as the scope sheet holds them. */
const { photos } = defineProps<{ photos: readonly string[] }>();
</script>

<template>
    <ul class="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <li v-for="(photo, index) in photos" :key="photo">
            <img
                :src="photo"
                :alt="`Damage ${index + 1}`"
                loading="lazy"
                class="aspect-[3/2] w-full rounded-lg object-cover"
            />
        </li>
    </ul>
</template>
