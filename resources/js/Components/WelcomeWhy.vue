<script setup lang="ts">
/** The floating "Today at AquaShield" bar: categories, not invented counters. */
import { CircleDollarSign, Clock, Users } from '@lucide/vue';
import { vReveal } from '@/lib/reveal';

const TODAY = [
    { icon: Clock, label: 'On-call rotation' },
    { icon: CircleDollarSign, label: 'Claims in flight' },
    { icon: Users, label: 'Crews today' },
];
</script>

<template>
    <section aria-labelledby="welcome-why-heading" class="bg-aq-void relative">
        <div class="mx-auto w-full max-w-6xl px-6 py-8 sm:px-8 sm:py-10 lg:px-12">
            <div
                v-reveal
                class="aq-glass flex flex-wrap items-center gap-x-8 gap-y-5 rounded-2xl px-6 py-5"
            >
                <h2
                    id="welcome-why-heading"
                    class="text-aq-ink-muted text-xs font-semibold tracking-[0.18em] uppercase"
                >
                    Today at AquaShield
                </h2>

                <ul class="flex flex-wrap items-center gap-3">
                    <li
                        v-for="(signal, index) in TODAY"
                        :key="signal.label"
                        class="border-aq-line bg-aq-elevated/60 flex animate-[aq-levitate_6s_ease-in-out_infinite] items-center gap-2.5 rounded-xl border px-4 py-3 motion-reduce:animate-none"
                        :style="{ animationDelay: `${index * -2}s` }"
                    >
                        <component
                            :is="signal.icon"
                            class="text-aq-accent size-4 shrink-0"
                            aria-hidden="true"
                        />
                        <span class="text-aq-ink-soft text-xs font-semibold">
                            {{ signal.label }}
                        </span>
                    </li>
                </ul>
            </div>
        </div>
    </section>
</template>
