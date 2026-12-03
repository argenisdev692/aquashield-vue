<script setup lang="ts">
/**
 * Decorative pointer-following glow. Never attached on coarse pointers or under
 * reduced motion; writes are coalesced to one animation frame and go straight to
 * CSS variables, so pointer moves do not re-render anything.
 */
import { onScopeDispose, shallowRef, useTemplateRef } from 'vue';
import { useEventListener, useMediaQuery } from '@vueuse/core';

const coarse = useMediaQuery('(pointer: coarse)');
const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
const orb = useTemplateRef('orb');
const active = shallowRef(false);

let frame = 0;
let x = 0;
let y = 0;

const paint = (): void => {
    frame = 0;
    orb.value?.style.setProperty('--cursor-x', `${x}px`);
    orb.value?.style.setProperty('--cursor-y', `${y}px`);
    active.value = orb.value !== null;
};

useEventListener(
    window,
    'pointermove',
    (event: PointerEvent) => {
        if (coarse.value || reduced.value) {
            return;
        }

        x = event.clientX;
        y = event.clientY;

        if (frame === 0) {
            frame = window.requestAnimationFrame(paint);
        }
    },
    { passive: true },
);

onScopeDispose(() => window.cancelAnimationFrame(frame));
</script>

<template>
    <Teleport to="body">
        <div
            v-if="!coarse && !reduced"
            ref="orb"
            :class="['cursor-orb', { 'cursor-orb--active': active }]"
            aria-hidden="true"
        />
    </Teleport>
</template>
