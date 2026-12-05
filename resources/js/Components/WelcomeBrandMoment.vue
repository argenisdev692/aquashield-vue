<script setup lang="ts">
/**
 * The brand moment: the shield assembles out of water behind a poster.
 *
 * The still mark is the real content. The scene mounts only near the viewport,
 * and never under reduced motion, Save-Data, low memory or without WebGL 2.
 * Leaving the band unmounts the renderer, so no GPU work happens offscreen.
 */
import { computed, defineAsyncComponent, onErrorCaptured, shallowRef, useTemplateRef } from 'vue';
import { useIntersectionObserver, useMediaQuery } from '@vueuse/core';
import { ArrowDown, Check } from '@lucide/vue';
import { useMotionPause } from '@/lib/motion-pause';
import { cn } from '@/lib/utils';

// `three` is large; the dynamic import keeps it out of the Welcome chunk.
const BrandMarkScene = defineAsyncComponent(() => import('./BrandMarkScene.vue'));

const PILLS = ['Live Dispatch', 'Claim Tracking', 'Instant Invoicing'];

type BudgetNavigator = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };

const deviceAllowsScene = (): boolean => {
    const device = navigator as BudgetNavigator;

    if (device.connection?.saveData === true) {
        return false;
    }

    if (typeof device.deviceMemory === 'number' && device.deviceMemory < 4) {
        return false;
    }

    return document.createElement('canvas').getContext('webgl2') !== null;
};

const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
const { paused } = useMotionPause();
const stage = useTemplateRef<HTMLDivElement>('stage');
const nearby = shallowRef(false);
const ready = shallowRef(false);
const failed = shallowRef(false);
const capable = shallowRef<boolean | null>(null);

useIntersectionObserver(
    stage,
    (entries) => {
        const visible = entries.at(-1)?.isIntersecting ?? false;

        // Probe the device once, and only when the band is actually reached.
        if (visible && capable.value === null) {
            capable.value = deviceAllowsScene();
        }

        nearby.value = visible;

        if (!visible) {
            // The poster returns, so a re-entry never shows an empty square.
            ready.value = false;
        }
    },
    { rootMargin: '240px 0px' },
);

const showScene = computed(
    () =>
        nearby.value &&
        capable.value === true &&
        !reduceMotion.value &&
        !paused.value &&
        !failed.value,
);

// A renderer that cannot start leaves the poster; it never takes the page down.
onErrorCaptured(() => {
    failed.value = true;

    return false;
});
</script>

<template>
    <section
        aria-labelledby="brand-moment-heading"
        class="bg-aq-void relative isolate overflow-hidden"
    >
        <div aria-hidden="true" class="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
            <div
                class="aq-mesh-orb aq-mesh-aqua top-1/2 left-2/3 h-136 w-136 -translate-x-1/2 -translate-y-1/2 opacity-75"
            />
        </div>

        <div
            class="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 px-6 pt-16 pb-12 sm:px-8 lg:grid-cols-12 lg:gap-12 lg:px-12 lg:py-20"
        >
            <div class="order-2 lg:order-1 lg:col-span-6">
                <p class="text-aq-accent text-xs font-semibold tracking-[0.18em] uppercase">
                    The mark
                </p>
                <h2
                    id="brand-moment-heading"
                    class="text-aq-ink mt-4 max-w-md text-3xl font-bold tracking-[-0.02em] text-balance sm:text-4xl"
                >
                    One shield. Every job.
                </h2>
                <p class="text-aq-ink-soft mt-5 max-w-md leading-relaxed text-pretty">
                    Dispatch, jobs, customers, invoices and claims — one surface. The shield is the
                    reminder that every ticket is someone's home.
                </p>

                <ul
                    aria-label="Core workflow capabilities"
                    class="mt-6 flex flex-wrap items-center gap-2.5"
                >
                    <li
                        v-for="pill in PILLS"
                        :key="pill"
                        class="border-aq-line bg-aq-elevated/45 text-aq-ink-soft inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium backdrop-blur-sm"
                    >
                        <span aria-hidden="true" class="bg-aq-accent size-1.5 rounded-full" />
                        <span>{{ pill }}</span>
                    </li>
                </ul>

                <div class="mt-7">
                    <a
                        href="#workspace"
                        class="group text-aq-accent hover:text-aq-accent-soft focus-visible:outline-aq-accent inline-flex items-center gap-2 text-sm font-semibold transition-colors duration-200 focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 motion-reduce:transition-none"
                    >
                        <span>Explore live workspace</span>
                        <ArrowDown
                            class="size-4 transition-transform duration-200 group-hover:translate-y-0.5 motion-reduce:transform-none"
                            aria-hidden="true"
                        />
                    </a>
                </div>
            </div>

            <div ref="stage" class="order-1 lg:order-2 lg:col-span-6">
                <div class="relative mx-auto aspect-[5/4] w-full max-w-[25rem]">
                    <div
                        aria-hidden="true"
                        class="bg-aq-accent/15 pointer-events-none absolute inset-6 -z-10 rounded-full blur-3xl"
                    />

                    <!-- The poster holds the exact box of the cloud: no layout shift. -->
                    <div
                        :class="
                            cn(
                                'absolute inset-0 flex items-center justify-center transition-opacity duration-500 motion-reduce:transition-none',
                                ready && showScene ? 'opacity-0' : 'opacity-100',
                            )
                        "
                    >
                        <span aria-hidden="true" class="aq-mark aspect-[358/402] h-44 sm:h-52">
                            <span class="aq-mark__water" />
                        </span>
                    </div>

                    <div
                        v-if="showScene"
                        :class="
                            cn(
                                'absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none',
                                ready ? 'opacity-100' : 'opacity-0',
                            )
                        "
                        aria-hidden="true"
                    >
                        <BrandMarkScene @ready="ready = true" />
                    </div>

                    <div
                        aria-hidden="true"
                        class="border-aq-line bg-aq-base/75 text-aq-ink-soft shadow-aq-void/50 pointer-events-none absolute top-3 right-2 hidden items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium shadow-lg backdrop-blur-md sm:inline-flex"
                    >
                        <span class="relative flex size-2 shrink-0">
                            <span
                                class="bg-aq-success absolute inline-flex size-full animate-[aq-pulse-ring_2.4s_ease-out_infinite] rounded-full"
                            />
                            <span class="bg-aq-success relative inline-flex size-2 rounded-full" />
                        </span>
                        <span class="tabular-nums">Job · 4082 · Active Mitigation</span>
                    </div>

                    <div
                        aria-hidden="true"
                        class="border-aq-line bg-aq-base/75 text-aq-ink-soft shadow-aq-void/50 pointer-events-none absolute bottom-3 left-2 hidden items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium shadow-lg backdrop-blur-md sm:inline-flex"
                    >
                        <Check class="text-aq-accent size-3.5 shrink-0" />
                        <span>Claim &amp; Invoice Synced</span>
                    </div>
                </div>
            </div>
        </div>
    </section>
</template>
