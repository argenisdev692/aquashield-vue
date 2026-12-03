<script setup lang="ts">
/**
 * Dashboard metric tile. With `href` the whole tile is the link, one focus ring.
 * Direction is encoded by arrow, sign and words, never colour alone.
 */
import { computed } from 'vue';
import { Link } from '@inertiajs/vue3';
import { ArrowUpRight } from '@lucide/vue';
import { sparklineGeometry } from '@/lib/sparkline';
import { cn } from '@/lib/utils';

type Trend = 'up' | 'down' | 'flat';

const {
    label,
    value,
    delta = null,
    trend = 'flat',
    series = undefined,
    index = 0,
    href = undefined,
} = defineProps<{
    label: string;
    value: string | number;
    /** Null renders no chip rather than inventing a trend. */
    delta?: string | null;
    trend?: Trend;
    /** Daily counts, oldest first; fewer than two points renders nothing. */
    series?: readonly number[];
    /** Position in the row, for the entrance stagger. */
    index?: number;
    href?: string;
}>();

const TREND_PATHS: Record<Trend, readonly string[]> = {
    up: ['M3 17l6-6 4 4 8-8', 'M14 7h7v7'],
    down: ['M3 7l6 6 4-4 8 8', 'M14 17h7v-7'],
    flat: ['M3 12h18'],
};

const TREND_TONE: Record<Trend, string> = {
    up: 'text-aq-success-strong',
    down: 'text-aq-danger-strong',
    flat: 'text-surface-500 dark:text-surface-300',
};

const sparkline = computed(() => (series === undefined ? null : sparklineGeometry(series)));
const peak = computed(() => (series ? Math.max(...series) : 0));
</script>

<template>
    <div class="aq-rise h-full" :style="{ animationDelay: `${Math.min(index * 70, 280)}ms` }">
        <component
            :is="href ? Link : 'div'"
            :href="href"
            :class="
                cn(
                    'block h-full rounded-xl',
                    href &&
                        'focus-visible:outline-aq-focus transition-shadow duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none',
                )
            "
        >
            <div
                class="group border-aq-content-line bg-aq-card hover:border-aq-content-line-strong relative flex h-full flex-col overflow-hidden rounded-xl border p-4 transition-[translate,border-color,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-(--aq-shadow-lift) motion-reduce:transition-none sm:p-5"
            >
                <div class="flex items-start gap-3">
                    <span
                        v-if="$slots.icon"
                        class="bg-aq-accent/10 text-aq-accent group-hover:bg-aq-accent/15 grid size-10 shrink-0 place-items-center rounded-xl transition-colors duration-200 motion-reduce:transition-none"
                        aria-hidden="true"
                    >
                        <slot name="icon" />
                    </span>
                    <div class="min-w-0 flex-1">
                        <p
                            class="text-surface-600 dark:text-surface-300 truncate text-xs font-semibold tracking-[0.12em] uppercase"
                        >
                            {{ label }}
                        </p>
                        <div class="mt-2 flex items-end justify-between gap-3">
                            <p
                                class="text-surface-900 dark:text-surface-0 text-[2rem] leading-none font-bold tracking-tight tabular-nums"
                            >
                                {{ value }}
                            </p>
                            <svg
                                v-if="sparkline && series"
                                role="img"
                                :aria-label="`Daily trend over ${series.length} days, peak ${peak}`"
                                viewBox="0 0 120 32"
                                preserveAspectRatio="none"
                                class="text-aq-accent h-8 w-24 shrink-0 sm:w-28"
                            >
                                <path :d="sparkline.area" fill="currentColor" opacity="0.12" />
                                <path
                                    :d="sparkline.line"
                                    fill="none"
                                    stroke="currentColor"
                                    stroke-width="1.5"
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                    vector-effect="non-scaling-stroke"
                                />
                            </svg>
                        </div>
                    </div>
                </div>

                <div class="mt-auto flex items-center justify-between gap-2 pt-3">
                    <span
                        v-if="delta !== null"
                        class="border-aq-content-line bg-surface-50 text-surface-600 dark:bg-aq-card-hover dark:text-surface-200 inline-flex min-w-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium"
                    >
                        <svg
                            aria-hidden="true"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            :class="cn('size-3 shrink-0', TREND_TONE[trend])"
                        >
                            <path v-for="path in TREND_PATHS[trend]" :key="path" :d="path" />
                        </svg>
                        <span class="truncate">{{ delta }}</span>
                    </span>
                    <span v-else />
                    <ArrowUpRight
                        v-if="href"
                        class="text-surface-400 group-hover:text-aq-accent dark:text-surface-500 dark:group-hover:text-aq-accent size-3.5 shrink-0 transition-colors duration-150 motion-reduce:transition-none"
                        aria-hidden="true"
                    />
                </div>
            </div>
        </component>
    </div>
</template>
