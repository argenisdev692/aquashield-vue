<script setup lang="ts">
/** Product band: the app shown, not described, with a one-shot specular pass. */
import { vReveal } from '@/lib/reveal';

const mockup = '/img/mockup.webp';
</script>

<template>
    <section aria-labelledby="mockup-heading" class="bg-aq-void relative">
        <div aria-hidden="true" class="pointer-events-none absolute inset-0 overflow-hidden">
            <div class="aq-grid-overlay absolute inset-0" />
        </div>

        <div class="relative mx-auto w-full max-w-5xl px-6 pt-10 pb-4 sm:px-8">
            <h2
                id="mockup-heading"
                v-reveal
                class="text-aq-ink-muted text-center text-xs font-semibold tracking-[0.18em] uppercase"
            >
                The workspace
            </h2>

            <div v-reveal="1" class="aq-settle">
                <div
                    class="border-aq-line bg-aq-base shadow-aq-void/60 ring-aq-accent/10 relative mt-8 overflow-hidden rounded-2xl border shadow-2xl ring-1"
                >
                    <div
                        class="border-aq-line bg-aq-elevated/40 flex items-center gap-3 border-b px-4 py-3"
                    >
                        <span class="flex shrink-0 items-center gap-1.5" aria-hidden="true">
                            <span class="bg-aq-ink-disabled size-2.5 rounded-full" />
                            <span class="bg-aq-ink-disabled size-2.5 rounded-full" />
                            <span class="bg-aq-ink-disabled size-2.5 rounded-full" />
                        </span>
                        <span class="flex min-w-0 items-center gap-2">
                            <span aria-hidden="true" class="relative flex size-2 shrink-0">
                                <span
                                    class="bg-aq-success absolute inline-flex size-full animate-[aq-pulse-ring_2.4s_ease-out_infinite] rounded-full"
                                />
                                <span
                                    class="bg-aq-success relative inline-flex size-2 rounded-full"
                                />
                            </span>
                            <span class="text-aq-ink-muted truncate text-xs font-medium">
                                AquaShield · Operations workspace
                            </span>
                        </span>
                    </div>

                    <img
                        :src="mockup"
                        alt="The AquaShield operations workspace: the dispatch board, open work orders, monthly revenue and average response time on the dashboard."
                        width="1911"
                        height="898"
                        loading="lazy"
                        decoding="async"
                        class="bg-aq-void block w-full"
                    />

                    <span
                        aria-hidden="true"
                        class="aq-shine-pass bg-aq-sheen/25 pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 opacity-0 blur-md"
                    />
                </div>
            </div>
        </div>
    </section>
</template>
