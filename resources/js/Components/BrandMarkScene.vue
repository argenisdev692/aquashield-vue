<script setup lang="ts">
/**
 * Canvas shell for the shield's water moment. `alpha` + `clear-alpha=0` let the
 * navy section show through; the DPR cap and `low-power` keep it ambience.
 */
import { TresCanvas } from '@tresjs/core';
import BrandMarkParticles from './BrandMarkParticles.vue';

const emit = defineEmits<{ ready: [] }>();

// Plain object on purpose: the frame loop reads it, nothing re-renders from it.
const pointer = { x: 0, y: 0 };

const onPointerMove = (event: PointerEvent): void => {
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();

    if (rect.width === 0 || rect.height === 0) {
        return;
    }

    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
};
</script>

<template>
    <div class="h-full w-full" @pointermove="onPointerMove">
        <TresCanvas
            :alpha="true"
            :antialias="false"
            :clear-alpha="0"
            :dpr="[1, 1.5]"
            power-preference="low-power"
        >
            <!-- z = 3 / tan(22.5deg): a 6-unit view height behind a 4-unit mark. -->
            <TresPerspectiveCamera :position="[0, 0, 7.24]" :fov="45" :look-at="[0, 0, 0]" />
            <BrandMarkParticles :pointer="pointer" @ready="emit('ready')" />
        </TresCanvas>
    </div>
</template>
