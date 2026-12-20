<script setup lang="ts">
/**
 * The shield as a cloud of water, sampled from the logo's own alpha channel.
 * It assembles once and holds: motion that starts by itself must end within
 * five seconds (WCAG 2.2.2). After that only the pointer moves it.
 *
 * The buffers are plain variables: they change every frame and must never be
 * reactive. This component owns the GPU resources and releases them.
 */
import { onBeforeUnmount, onMounted, shallowRef } from 'vue';
import { useLoop } from '@tresjs/core';
import {
    AdditiveBlending,
    BufferAttribute,
    BufferGeometry,
    CanvasTexture,
    Color,
    Points,
    PointsMaterial,
    SRGBColorSpace,
} from 'three';

const { pointer } = defineProps<{ pointer: { x: number; y: number } }>();
const emit = defineEmits<{ ready: [] }>();

const MARK_SRC = '/img/logo-mark.webp';
const ART_HEIGHT = 4;
const SAMPLE_STEP = 2;
const ASSEMBLE_SECONDS = 2.4;

const cloud = shallowRef<Points<BufferGeometry, PointsMaterial> | null>(null);

let targets: Float32Array | null = null;
let scatters: Float32Array | null = null;
let seeds: Float32Array | null = null;
let disposed = false;
/* When the cloud first rendered, and whether every drop has landed. */
let startedAt: number | null = null;
let settled = false;

/* Tokens, not literals, so the cloud follows a palette change. */
const cssToken = (name: string): string =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim();

const smoothstep = (edge0: number, edge1: number, value: number): number => {
    const x = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));

    return x * x * (3 - 2 * x);
};

/* A soft dot generated in memory: no request, nothing for the image CSP. */
const sprite = (color: string): CanvasTexture => {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const context = canvas.getContext('2d');

    if (context) {
        const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
        gradient.addColorStop(0, color);
        gradient.addColorStop(0.55, color);
        gradient.addColorStop(1, 'transparent');
        context.fillStyle = gradient;
        context.fillRect(0, 0, 64, 64);
    }

    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;

    return texture;
};

const build = async (): Promise<void> => {
    const image = new Image();
    image.decoding = 'async';
    image.src = MARK_SRC;

    try {
        await image.decode();
    } catch {
        // The poster stays: a decorative band shows less rather than failing.
        return;
    }

    // Unmounted while decoding: nothing may be allocated, nothing would free it.
    if (disposed) {
        return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d', { willReadFrequently: true });

    if (!context) {
        return;
    }

    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;

    const palette = [
        '--color-aq-accent',
        '--color-aq-accent-soft',
        '--color-aq-success',
        '--color-aq-ink',
    ]
        .map(cssToken)
        .filter((value) => value.length > 0)
        .map((value) => new Color(value));
    const base = palette[0];
    const sheen = cssToken('--color-aq-sheen');

    if (!base || sheen.length === 0) {
        return;
    }

    const scale = ART_HEIGHT / canvas.height;
    const targetValues: number[] = [];
    const scatterValues: number[] = [];
    const colorValues: number[] = [];
    const seedValues: number[] = [];

    for (let y = 0; y < canvas.height; y += SAMPLE_STEP) {
        for (let x = 0; x < canvas.width; x += SAMPLE_STEP) {
            if ((pixels[(y * canvas.width + x) * 4 + 3] ?? 0) < 140) {
                continue;
            }

            const angle = Math.random() * Math.PI * 2;
            const radius = 1.2 + Math.random() * 1.6;

            targetValues.push(
                (x - canvas.width / 2) * scale,
                (canvas.height / 2 - y) * scale,
                (Math.random() - 0.5) * 0.06,
            );
            scatterValues.push(
                Math.cos(angle) * radius,
                Math.sin(angle) * radius * 0.95,
                (Math.random() - 0.5) * 1.4,
            );

            const color = palette[Math.floor(Math.random() * palette.length)] ?? base;
            colorValues.push(color.r, color.g, color.b);
            seedValues.push(Math.random() * Math.PI * 2);
        }
    }

    if (seedValues.length === 0) {
        return;
    }

    targets = new Float32Array(targetValues);
    scatters = new Float32Array(scatterValues);
    seeds = new Float32Array(seedValues);

    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(scatterValues), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(colorValues), 3));

    const points = new Points(
        geometry,
        new PointsMaterial({
            size: 0.062,
            map: sprite(sheen),
            transparent: true,
            depthWrite: false,
            blending: AdditiveBlending,
            vertexColors: true,
            sizeAttenuation: true,
            opacity: 0.98,
        }),
    );
    points.frustumCulled = false;
    cloud.value = points;

    emit('ready');
};

const { onBeforeRender } = useLoop();

onBeforeRender(({ elapsed }) => {
    const points = cloud.value;

    if (!points || !targets || !scatters || !seeds) {
        return;
    }

    startedAt ??= elapsed;
    const time = elapsed - startedAt;

    if (!settled) {
        const attribute = points.geometry.getAttribute('position') as BufferAttribute;
        const positions = attribute.array as Float32Array;
        const assemble = smoothstep(0, ASSEMBLE_SECONDS, time);
        const drift = (1 - assemble) * 0.22;

        for (let index = 0; index < seeds.length; index += 1) {
            const offset = index * 3;
            const seed = seeds[index]!;
            const from = (axis: number): number => scatters![offset + axis]!;
            const to = (axis: number): number => targets![offset + axis]!;

            positions[offset] =
                from(0) + (to(0) - from(0)) * assemble + Math.sin(time * 0.7 + seed) * drift;
            positions[offset + 1] =
                from(1) + (to(1) - from(1)) * assemble + Math.cos(time * 0.6 + seed) * drift;
            positions[offset + 2] = from(2) + (to(2) - from(2)) * assemble;
        }

        attribute.needsUpdate = true;
        settled = assemble === 1;
    }

    points.rotation.y += (pointer.x * 0.22 - points.rotation.y) * 0.06;
    points.rotation.x += (-pointer.y * 0.16 - points.rotation.x) * 0.06;
});

onMounted(() => {
    void build();
});

onBeforeUnmount(() => {
    disposed = true;
    // `<primitive>` does not dispose its object by default.
    cloud.value?.geometry.dispose();
    cloud.value?.material.map?.dispose();
    cloud.value?.material.dispose();
    cloud.value = null;
    targets = null;
    scatters = null;
    seeds = null;
});
</script>

<template>
    <primitive v-if="cloud" :object="cloud" />
</template>
