<script setup lang="ts">
/**
 * Hero: kinetic headline, shield with the rising tide, live Houston clock and
 * one action. Greeting and clock read the same instant in Houston time, not the
 * visitor's zone.
 */
import { computed, shallowRef } from 'vue';
import { Link } from '@inertiajs/vue3';
import { useIntervalFn } from '@vueuse/core';
import { motion } from 'motion-v';
import { PanelsTopLeft } from '@lucide/vue';
import { useEntrance, useLineReveal, useRise, useWord } from '@/lib/motion';

const HOUSTON = 'America/Chicago';
const clock = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: HOUSTON,
});
const hourOfDay = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    hourCycle: 'h23',
    timeZone: HOUSTON,
});

const now = shallowRef(new Date());
useIntervalFn(() => {
    now.value = new Date();
}, 15_000);

const time = computed(() => clock.format(now.value));
const greeting = computed(() => {
    const hour = Number(hourOfDay.format(now.value));

    if (hour < 12) {
        return 'Good morning';
    }

    return hour < 18 ? 'Good afternoon' : 'Good evening';
});

const CAPABILITIES = [
    'Live dispatch board',
    'Jobs & work orders',
    'Customers & properties',
    'Invoices & insurance claims',
];
const HEADLINE = ['Water wins', 'every minute', 'you wait.'];

const entrance = useEntrance();
const rise = useRise();
const lineReveal = useLineReveal();
const word = useWord();
</script>

<template>
    <section
        class="bg-aq-void relative isolate flex min-h-[100svh] flex-col overflow-hidden"
        aria-labelledby="welcome-heading"
    >
        <!-- Ambient field: a three-field gradient mesh under the grid. -->
        <div aria-hidden="true" class="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
            <div
                class="aq-mesh-orb aq-mesh-aqua -top-44 left-1/2 h-152 w-248 -translate-x-1/2 animate-[aq-orb-drift_26s_ease-in-out_infinite] motion-reduce:animate-none"
            />
            <div
                class="aq-mesh-orb aq-mesh-navy top-[16%] -right-44 h-168 w-168 animate-[aq-orb-drift_31s_ease-in-out_-14s_infinite_reverse] motion-reduce:animate-none"
            />
            <div
                class="aq-mesh-orb aq-mesh-green -bottom-40 left-[6%] h-120 w-120 animate-[aq-orb-drift_37s_ease-in-out_-21s_infinite] motion-reduce:animate-none"
            />
            <div class="aq-grid-overlay absolute inset-0" />
        </div>
        <div
            aria-hidden="true"
            class="from-aq-void pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-48 bg-linear-to-t to-transparent"
        />

        <motion.div
            :variants="entrance"
            initial="hidden"
            animate="show"
            class="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-6 pt-28 pb-24 text-center sm:px-8"
        >
            <motion.div :variants="rise" class="mb-6 flex justify-center" aria-hidden="true">
                <span class="aq-mark aspect-[358/402] h-15 sm:h-16">
                    <span class="aq-mark__water" />
                </span>
            </motion.div>

            <motion.p
                :variants="rise"
                class="text-aq-ink-muted inline-flex items-center gap-2.5 text-xs font-medium tracking-wide sm:text-sm"
            >
                <span class="relative flex size-2" aria-hidden="true">
                    <span
                        class="bg-aq-success absolute inline-flex size-full animate-[aq-pulse-ring_2.4s_ease-out_infinite] rounded-full"
                    />
                    <span class="bg-aq-success relative inline-flex size-2 rounded-full" />
                </span>
                <span>
                    {{ greeting }} — workspace online ·
                    <span class="whitespace-nowrap">
                        Houston <span class="tabular-nums">{{ time }}</span>
                    </span>
                </span>
            </motion.p>

            <h1
                id="welcome-heading"
                class="text-aq-ink mt-6 text-[clamp(2.5rem,min(9vw,10vh),7rem)] leading-[0.98] font-bold tracking-[-0.04em]"
            >
                <span class="sr-only">{{ HEADLINE.join(' ') }}</span>
                <motion.span
                    v-for="(line, lineIndex) in HEADLINE"
                    :key="line"
                    aria-hidden="true"
                    class="block"
                    :variants="lineReveal"
                    initial="hidden"
                    animate="show"
                >
                    <motion.span
                        v-for="(token, tokenIndex) in line.split(' ')"
                        :key="tokenIndex"
                        :class="[
                            'mr-[0.24em] inline-block last:mr-0',
                            lineIndex === 2 && 'aq-grad-ink',
                        ]"
                        :variants="word"
                    >
                        {{ token }}
                    </motion.span>
                </motion.span>
            </h1>

            <motion.p
                :variants="rise"
                class="text-aq-ink-soft mt-6 max-w-xl text-base leading-relaxed text-pretty sm:text-lg"
            >
                The internal workspace for AquaShield operations — dispatch, jobs, customers,
                invoicing and insurance claims in one place.
            </motion.p>

            <motion.div :variants="rise" class="mt-8 flex justify-center">
                <Link
                    href="/dashboard"
                    class="group bg-aq-accent text-aq-void shadow-aq-accent/25 hover:shadow-aq-accent/35 focus-visible:outline-aq-accent relative inline-flex h-13 items-center justify-center gap-2 overflow-hidden rounded-xl px-8 text-sm font-semibold shadow-lg transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 active:translate-y-0 motion-reduce:transform-none motion-reduce:transition-none"
                >
                    <span
                        aria-hidden="true"
                        class="bg-aq-sheen/45 pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 blur-sm transition-opacity duration-300 group-hover:animate-[aq-shine_1.1s_ease-out] group-hover:opacity-100 group-focus-visible:animate-[aq-shine_1.1s_ease-out] group-focus-visible:opacity-100 motion-reduce:animate-none"
                    />
                    <PanelsTopLeft class="size-4 shrink-0" aria-hidden="true" />
                    Open dashboard
                </Link>
            </motion.div>

            <!-- Hidden on phones: the line above already lists the same surfaces. -->
            <motion.p
                :variants="rise"
                class="text-aq-ink-muted mt-9 hidden flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-sm sm:flex"
            >
                <span
                    v-for="(capability, index) in CAPABILITIES"
                    :key="capability"
                    class="inline-flex items-center gap-3 whitespace-nowrap"
                >
                    <span v-if="index > 0" aria-hidden="true" class="text-aq-ink-disabled">·</span>
                    <span>{{ capability }}</span>
                </span>
            </motion.p>
        </motion.div>
    </section>
</template>
