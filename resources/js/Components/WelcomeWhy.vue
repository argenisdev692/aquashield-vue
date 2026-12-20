<script setup lang="ts">
/** The floating "In the workspace" bar: categories, not invented counters. */
import { Clock, FileText, Users } from '@lucide/vue';
import { vReveal } from '@/lib/reveal';

const TODAY = [
    { icon: Clock, label: 'Scheduled inspections' },
    { icon: FileText, label: 'Claims in progress' },
    { icon: Users, label: 'Customer records' },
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
                    In the workspace
                </h2>

                <ul class="flex flex-wrap items-center gap-3">
                    <li
                        v-for="(signal, index) in TODAY"
                        :key="signal.label"
                        class="aq-levitate border-aq-line bg-aq-elevated/60 shadow-aq-void/50 flex items-center gap-2.5 rounded-xl border px-4 py-3 shadow-lg"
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
