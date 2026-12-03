<script setup lang="ts">
/** The workspace surfaces: four entries into the same board. */
import { Link } from '@inertiajs/vue3';
import { motion } from 'motion-v';
import { ArrowRight, CalendarDays, Columns3, ReceiptText, Users } from '@lucide/vue';
import { useReveal } from '@/lib/motion';

const SURFACES = [
    {
        title: 'Dispatch board',
        body: 'The live pipeline: every lead, every job, every stage — from first call to close-out.',
        action: 'Open pipeline',
        href: '/dashboard#pipeline',
        icon: Columns3,
    },
    {
        title: 'Jobs & work orders',
        body: "Today's crews, the next visit and the work that is already on the calendar.",
        action: 'Open schedule',
        // The schedule lives in the dashboard pipeline section (calendar view).
        href: '/dashboard#pipeline',
        icon: CalendarDays,
    },
    {
        title: 'Customers & properties',
        body: 'Contacts, addresses and job history, attached to the work order they belong to.',
        action: 'Open workspace',
        href: '/dashboard',
        icon: Users,
    },
    {
        title: 'Invoices & claims',
        body: 'Revenue, outstanding balances and insurance claims in the same view.',
        action: 'Open revenue',
        href: '/dashboard#kpis',
        icon: ReceiptText,
    },
];

const heading = useReveal(0);
// One stagger step per card, resolved once for the fixed list.
const cards = SURFACES.map((surface, index) => ({ ...surface, variants: useReveal(index) }));
</script>

<template>
    <section id="workspace" aria-labelledby="paths-heading" class="bg-aq-void relative">
        <div
            aria-hidden="true"
            class="via-aq-accent/25 mx-auto h-px w-full max-w-6xl bg-linear-to-r from-transparent to-transparent"
        />

        <div class="mx-auto w-full max-w-6xl px-6 pt-14 pb-16 sm:px-8 lg:px-12 lg:pt-18 lg:pb-20">
            <motion.div
                initial="hidden"
                while-in-view="show"
                :in-view-options="{ once: true, margin: '-80px' }"
                :variants="heading"
                class="max-w-2xl"
            >
                <p class="text-aq-accent text-xs font-semibold tracking-[0.18em] uppercase">
                    Inside the workspace
                </p>
                <h2
                    id="paths-heading"
                    class="text-aq-ink mt-4 text-3xl font-bold tracking-[-0.02em] text-balance sm:text-4xl"
                >
                    From intake to payout on one board.
                </h2>
                <p class="text-aq-ink-soft mt-4 max-w-xl leading-relaxed">
                    The board is the front door. Each surface below opens the same live job — not a
                    copy of it.
                </p>
            </motion.div>

            <div class="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <motion.div
                    v-for="card in cards"
                    :key="card.title"
                    initial="hidden"
                    while-in-view="show"
                    :in-view-options="{ once: true, margin: '-60px' }"
                    :variants="card.variants.value"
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
                </motion.div>
            </div>
        </div>
    </section>
</template>
