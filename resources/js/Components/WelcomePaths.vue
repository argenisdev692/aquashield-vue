<script setup lang="ts">
/** Four entries, one per working screen. */
import { Link } from '@inertiajs/vue3';
import { ArrowRight, Calendar, FileText, SquareKanban, Users } from '@lucide/vue';
import { vReveal } from '@/lib/reveal';

const SURFACES = [
    {
        title: 'Lead pipeline',
        body: 'Every lead and its stage, from first contact onward.',
        action: 'Open pipeline',
        href: '/leads/board',
        icon: SquareKanban,
    },
    {
        title: 'Inspections',
        body: 'The appointment calendar: what is booked, and when.',
        action: 'Open appointments',
        href: '/appointments',
        icon: Calendar,
    },
    {
        title: 'Customers & properties',
        body: 'Contacts and addresses, with the properties that belong to each customer.',
        action: 'Open customers',
        href: '/customers',
        icon: Users,
    },
    {
        title: 'Insurance claims',
        body: 'Each claim with its status, documents and public adjuster.',
        action: 'Open claims',
        href: '/claims',
        icon: FileText,
    },
];
</script>

<template>
    <section id="workspace" aria-labelledby="paths-heading" class="bg-aq-void relative">
        <div
            aria-hidden="true"
            class="via-aq-accent/25 mx-auto h-px w-full max-w-6xl bg-linear-to-r from-transparent to-transparent"
        />

        <div class="mx-auto w-full max-w-6xl px-6 pt-14 pb-16 sm:px-8 lg:px-12 lg:pt-18 lg:pb-20">
            <div v-reveal class="max-w-2xl">
                <p class="text-aq-accent text-xs font-semibold tracking-[0.18em] uppercase">
                    Inside the workspace
                </p>
                <h2
                    id="paths-heading"
                    class="text-aq-ink mt-4 text-3xl font-bold tracking-[-0.02em] text-balance sm:text-4xl"
                >
                    From first call to claim, in one place.
                </h2>
                <p class="text-aq-ink-soft mt-4 max-w-xl leading-relaxed">
                    Each card opens the screen where that work happens.
                </p>
            </div>

            <div class="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div
                    v-for="(card, index) in SURFACES"
                    :key="card.title"
                    v-reveal="index"
                    class="h-full"
                >
                    <Link
                        :href="card.href"
                        class="group border-aq-line bg-aq-elevated/40 hover:border-aq-line-strong hover:bg-aq-overlay/50 focus-visible:outline-aq-accent flex h-full flex-col rounded-2xl border p-6 transition-[transform,border-color,background-color] duration-200 hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transform-none motion-reduce:transition-none"
                    >
                        <span
                            class="border-aq-line bg-aq-base/60 text-aq-accent inline-flex size-11 items-center justify-center rounded-xl border transition-transform duration-300 group-hover:scale-105 motion-reduce:transform-none"
                        >
                            <component :is="card.icon" class="size-5" aria-hidden="true" />
                        </span>
                        <span class="text-aq-ink mt-5 text-base font-bold">{{ card.title }}</span>
                        <span class="text-aq-ink-soft mt-2 flex-1 text-sm leading-relaxed">
                            {{ card.body }}
                        </span>
                        <span
                            class="text-aq-accent mt-5 inline-flex items-center gap-1.5 text-sm font-semibold"
                        >
                            {{ card.action }}
                            <ArrowRight
                                class="size-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transform-none"
                                aria-hidden="true"
                            />
                        </span>
                    </Link>
                </div>
            </div>
        </div>
    </section>
</template>
