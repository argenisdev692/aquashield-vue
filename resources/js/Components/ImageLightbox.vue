<script setup lang="ts">
/**
 * Full-screen viewer with zoom. `index` is the picture on show, `null` when
 * closed. Reka's dialog traps the focus and closes on Escape; the arrows change
 * picture, or move it while zoomed.
 */
import { computed, shallowRef, useId, useTemplateRef, watch } from 'vue';
import { ChevronLeft, ChevronRight, LoaderCircle, ZoomIn, ZoomOut } from '@lucide/vue';
import { Button } from '@/Components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/Components/ui/dialog';
import { MAX_ZOOM, MIN_ZOOM, useImageZoom } from './useImageZoom';

const { images, title } = defineProps<{
    images: ReadonlyArray<{ url: string; alt: string }>;
    title: string;
}>();

const index = defineModel<number | null>('index', { required: true });

const image = computed(() => (index.value === null ? undefined : images[index.value]));
const open = computed({
    get: () => image.value !== undefined,
    set: (next) => {
        if (!next) {
            index.value = null;
        }
    },
});

const step = (by: -1 | 1): void => {
    if (index.value !== null) {
        index.value = Math.min(images.length - 1, Math.max(0, index.value + by));
    }
};

const stage = useTemplateRef<HTMLElement>('stage');
const picture = useTemplateRef<HTMLImageElement>('picture');
const zoom = useImageZoom(stage, picture, { onSwipe: step });
const { scale, zoomed, transform, dragging } = zoom;
const percent = computed(() => `${Math.round(scale.value * 100)}%`);

const status = shallowRef<'loading' | 'ready' | 'failed'>('loading');

/* A picture left behind keeps loading and still fires: only the one on screen counts. */
const settle = (event: Event, outcome: 'ready' | 'failed'): void => {
    if (event.target === picture.value) {
        status.value = outcome;
    }
};

/* The list can shrink under the viewer. A kept index would reopen it by itself
   once a picture filled that place again. */
watch(
    () => index.value !== null && image.value === undefined,
    (gone) => {
        if (gone) {
            index.value = null;
        }
    },
);

watch(
    () => image.value?.url,
    () => {
        status.value = 'loading';
        zoom.reset();
    },
);

/* The spinner and the percentage are silent to a screen reader; this says them.
   A failure announces itself as an alert. */
const announcement = computed(() => {
    if (status.value === 'loading') {
        return 'Loading image';
    }

    if (status.value === 'failed') {
        return '';
    }

    return zoomed.value ? `Zoom ${percent.value}` : 'Image fitted to the screen';
});

const helpId = useId();

/* The first control in the DOM is at its limit on opening ("Previous" on the
   first picture, "Zoom out" on a single one): start on one that works. */
const focusStart = (event: Event): void => {
    const start =
        event.target instanceof HTMLElement
            ? event.target.querySelector<HTMLElement>('[data-lightbox-start]')
            : null;

    if (start !== null) {
        event.preventDefault();
        start.focus();
    }
};

/* Opened from code, the dialog has no trigger to give the focus back to. */
let opener: HTMLElement | null = null;

watch(open, (next) => {
    if (next) {
        opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    }
});

const restoreFocus = (event: Event): void => {
    if (opener?.isConnected) {
        event.preventDefault();
        opener.focus();
    }
};

const onKeydown = (event: KeyboardEvent): void => {
    // Ctrl and Cmd with + or - belong to the browser's own zoom.
    if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
    }

    if (zoom.handleKey(event.key)) {
        event.preventDefault();
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        step(event.key === 'ArrowLeft' ? -1 : 1);
    }
};

/* `aria-disabled`, not `disabled`: a button that loses focus drops the keyboard. */
const LIMIT = 'aria-disabled:cursor-not-allowed aria-disabled:opacity-40';
</script>

<template>
    <Dialog v-model:open="open">
        <DialogContent
            class="flex h-dvh max-h-dvh max-w-none flex-col gap-3 overflow-hidden rounded-none p-3 sm:max-w-none sm:p-4"
            @keydown="onKeydown"
            @open-auto-focus="focusStart"
            @close-auto-focus="restoreFocus"
        >
            <DialogHeader class="pr-10">
                <DialogTitle class="truncate">{{ title }}</DialogTitle>
                <DialogDescription aria-live="polite">
                    Image {{ (index ?? 0) + 1 }} of {{ images.length }}
                </DialogDescription>
            </DialogHeader>

            <div
                ref="stage"
                data-lightbox-stage
                :class="[
                    'bg-surface-100 dark:bg-surface-800 relative min-h-0 flex-1 touch-none overflow-hidden rounded-lg select-none',
                    !zoomed ? 'cursor-zoom-in' : dragging ? 'cursor-grabbing' : 'cursor-grab',
                ]"
                v-on="zoom.gestures"
            >
                <p
                    v-if="status === 'failed'"
                    role="alert"
                    class="flex size-full items-center justify-center p-4 text-center"
                >
                    This image could not be loaded.
                </p>
                <img
                    v-else-if="image"
                    :key="image.url"
                    ref="picture"
                    :src="image.url"
                    :alt="image.alt"
                    draggable="false"
                    :class="[
                        'size-full object-contain',
                        !dragging &&
                            'transition-transform duration-150 motion-reduce:transition-none',
                    ]"
                    :style="{ transform }"
                    @load="settle($event, 'ready')"
                    @error="settle($event, 'failed')"
                />
                <LoaderCircle
                    v-if="status === 'loading'"
                    class="text-aq-accent-text pointer-events-none absolute inset-0 m-auto size-8 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                />
            </div>

            <div class="flex flex-wrap items-center justify-center gap-2">
                <Button
                    v-if="images.length > 1"
                    variant="outline"
                    size="icon-lg"
                    :class="LIMIT"
                    aria-label="Previous image"
                    :aria-disabled="index === 0"
                    @click="step(-1)"
                >
                    <ChevronLeft aria-hidden="true" />
                </Button>
                <Button
                    variant="outline"
                    size="icon-lg"
                    :class="LIMIT"
                    aria-label="Zoom out"
                    :aria-disabled="scale <= MIN_ZOOM"
                    @click="zoom.zoomOut"
                >
                    <ZoomOut aria-hidden="true" />
                </Button>
                <Button
                    variant="ghost"
                    size="lg"
                    class="min-w-16 tabular-nums"
                    :aria-label="`Reset zoom, now ${percent}`"
                    @click="zoom.handleKey('0')"
                >
                    {{ percent }}
                </Button>
                <Button
                    variant="outline"
                    size="icon-lg"
                    :class="LIMIT"
                    data-lightbox-start
                    aria-label="Zoom in"
                    :aria-describedby="helpId"
                    :aria-disabled="scale >= MAX_ZOOM"
                    @click="zoom.zoomIn"
                >
                    <ZoomIn aria-hidden="true" />
                </Button>
                <Button
                    v-if="images.length > 1"
                    variant="outline"
                    size="icon-lg"
                    :class="LIMIT"
                    aria-label="Next image"
                    :aria-disabled="index === images.length - 1"
                    @click="step(1)"
                >
                    <ChevronRight aria-hidden="true" />
                </Button>
            </div>

            <p :id="helpId" class="sr-only">
                Press plus or minus to zoom and zero to reset. The arrow keys move a zoomed
                picture<template v-if="images.length > 1"
                    >, and change the picture otherwise</template
                >.
            </p>
            <p role="status" class="sr-only">{{ announcement }}</p>
        </DialogContent>
    </Dialog>
</template>
