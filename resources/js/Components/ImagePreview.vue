<script setup lang="ts">
/**
 * A large photo preview that opens the viewer. A click on the picture is a
 * shortcut; the button is the control for keyboard and screen readers. Inside a
 * sortable list the picture still drags, and the button never does
 * (`data-sortable-controls`).
 */
import type { HTMLAttributes } from 'vue';
import { Maximize2 } from '@lucide/vue';
import { cn } from '@/lib/utils';

const {
    src,
    alt,
    viewLabel,
    fit = 'cover',
    class: className = undefined,
    buttonClass = undefined,
} = defineProps<{
    src: string;
    alt: string;
    /** The accessible name of the button, for example "View image 2". */
    viewLabel: string;
    /** `contain` shows the whole picture; `cover` fills the tile and crops. */
    fit?: 'cover' | 'contain';
    class?: HTMLAttributes['class'];
    buttonClass?: HTMLAttributes['class'];
}>();

const emit = defineEmits<{ view: [] }>();
defineSlots<{
    /** Badges over the picture. */
    default?(): unknown;
}>();
</script>

<template>
    <div
        :class="
            cn(
                'bg-surface-100 dark:bg-surface-800 relative aspect-4/3 w-full cursor-zoom-in overflow-hidden rounded-lg',
                className,
            )
        "
        @click="emit('view')"
    >
        <img
            :src="src"
            :alt="alt"
            width="640"
            height="480"
            loading="lazy"
            decoding="async"
            draggable="false"
            :class="[
                'size-full select-none',
                fit === 'contain' ? 'object-contain' : 'object-cover',
            ]"
        />
        <button
            type="button"
            data-sortable-controls
            :aria-label="viewLabel"
            :class="
                cn(
                    'bg-aq-void/60 text-aq-ink hover:bg-aq-void/80 focus-visible:outline-aq-focus absolute top-1.5 right-1.5 flex size-8 cursor-zoom-in items-center justify-center rounded-full transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none',
                    buttonClass,
                )
            "
            @click.stop="emit('view')"
        >
            <Maximize2 class="size-4" aria-hidden="true" />
        </button>
        <slot />
    </div>
</template>
