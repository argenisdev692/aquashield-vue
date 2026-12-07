<script setup lang="ts">
/**
 * The read-only gallery: a grid in the saved order, each image opening a larger
 * view with previous and next. Arrow keys work inside the viewer.
 */
import { computed, shallowRef } from 'vue';
import { ChevronLeft, ChevronRight } from '@lucide/vue';
import { Button } from '@/Components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/Components/ui/dialog';

const { images, title } = defineProps<{
    images: Modules.Portfolios.Data.PortfolioImageData[];
    title: string;
}>();

const current = shallowRef<number | null>(null);
const open = computed({
    get: () => current.value !== null,
    set: (next) => {
        if (!next) {
            current.value = null;
        }
    },
});
const image = computed(() => (current.value === null ? undefined : images[current.value]));

const step = (by: -1 | 1): void => {
    if (current.value !== null) {
        current.value = Math.min(images.length - 1, Math.max(0, current.value + by));
    }
};

const onKeydown = (event: KeyboardEvent): void => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        step(event.key === 'ArrowLeft' ? -1 : 1);
    }
};
</script>

<template>
    <ul
        v-if="images.length > 0"
        class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
        :aria-label="`${title} gallery`"
    >
        <li v-for="(item, index) in images" :key="item.uuid">
            <button
                type="button"
                class="bg-surface-100 dark:bg-surface-800 focus-visible:outline-aq-focus group block aspect-4/3 w-full overflow-hidden rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2"
                :aria-label="`Open image ${index + 1} of ${images.length}`"
                @click="current = index"
            >
                <img
                    :src="item.url"
                    alt=""
                    width="320"
                    height="240"
                    loading="lazy"
                    decoding="async"
                    class="size-full object-contain transition-transform duration-200 group-hover:scale-[1.03] motion-reduce:transition-none"
                />
            </button>
        </li>
    </ul>
    <p v-else class="text-surface-600 dark:text-surface-300 text-sm">
        This portfolio has no images.
    </p>

    <Dialog v-model:open="open">
        <DialogContent class="sm:max-w-3xl" @keydown="onKeydown">
            <DialogHeader>
                <DialogTitle>{{ title }}</DialogTitle>
                <DialogDescription>
                    Image {{ (current ?? 0) + 1 }} of {{ images.length }}
                </DialogDescription>
            </DialogHeader>
            <img
                v-if="image"
                :src="image.url"
                :alt="`${title}, image ${(current ?? 0) + 1} of ${images.length}`"
                class="bg-surface-100 dark:bg-surface-800 max-h-[70dvh] w-full rounded-lg object-contain"
            />
            <div class="flex justify-between gap-2">
                <Button variant="outline" :disabled="current === 0" @click="step(-1)">
                    <ChevronLeft class="size-4" aria-hidden="true" />
                    Previous
                </Button>
                <Button
                    variant="outline"
                    :disabled="current === images.length - 1"
                    @click="step(1)"
                >
                    Next
                    <ChevronRight class="size-4" aria-hidden="true" />
                </Button>
            </div>
        </DialogContent>
    </Dialog>
</template>
