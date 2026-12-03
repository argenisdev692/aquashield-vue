<script setup lang="ts">
/** Brand block, dispatch line, legal row and the public profiles. */
import { ArrowUpRight, Phone } from '@lucide/vue';
import SocialLinks from '@/Components/SocialLinks.vue';

/* Legal pages live on the official site and are linked, never copied. */
const LEGAL: readonly { label: string; href?: string }[] = [
    { label: 'Privacy Policy', href: 'https://aquashieldrestorationusa.com/privacy-policy' },
    {
        label: 'Terms & Conditions',
        href: 'https://aquashieldrestorationusa.com/terms-and-conditions',
    },
    { label: 'Cookie Policy' },
];

const year = new Date().getFullYear();
</script>

<template>
    <footer class="bg-aq-void relative">
        <div
            aria-hidden="true"
            class="via-aq-accent/45 absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent to-transparent"
        />
        <div class="mx-auto w-full max-w-6xl px-6 py-12 sm:px-8 lg:px-12">
            <div class="flex flex-col gap-10 lg:flex-row lg:items-start lg:justify-between">
                <div class="max-w-sm">
                    <p class="text-aq-ink text-sm font-bold">
                        AquaShield
                        <span class="text-aq-ink-muted ml-2 text-xs font-medium">
                            Restoration USA · Houston, Texas
                        </span>
                    </p>
                    <p class="text-aq-ink-muted mt-3 text-sm leading-relaxed">
                        Internal operations workspace for AquaShield Restoration USA.
                    </p>
                    <p
                        class="border-aq-line bg-aq-accent/6 text-aq-ink-soft mt-5 inline-flex items-center gap-2.5 rounded-full border px-3.5 py-1.5 text-xs font-medium"
                    >
                        <span aria-hidden="true" class="relative flex size-2">
                            <span
                                class="bg-aq-success absolute inline-flex size-full animate-[aq-pulse-ring_2.4s_ease-out_infinite] rounded-full"
                            />
                            <span class="bg-aq-success relative inline-flex size-2 rounded-full" />
                        </span>
                        24/7 dispatch · on site within 60 minutes
                    </p>
                    <a
                        href="tel:+17135876423"
                        aria-label="Dispatch line: (713) 587-6423"
                        class="border-aq-line bg-aq-accent/6 text-aq-ink hover:border-aq-line-strong hover:bg-aq-accent/10 focus-visible:outline-aq-accent mt-3 flex min-h-11 w-fit items-center gap-2.5 rounded-xl border px-4 text-sm font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:shadow-(--aq-glow-accent) focus-visible:outline-2 focus-visible:outline-offset-2 active:translate-y-0 motion-reduce:transform-none motion-reduce:transition-none"
                    >
                        <Phone class="text-aq-accent size-4" aria-hidden="true" />
                        (713) 587-6423
                    </a>
                </div>

                <nav aria-labelledby="footer-legal" class="flex flex-col">
                    <h2
                        id="footer-legal"
                        class="text-aq-ink-muted text-xs font-semibold tracking-[0.18em] uppercase"
                    >
                        Legal
                    </h2>
                    <ul class="mt-1.5 flex flex-col gap-1">
                        <li v-for="link in LEGAL" :key="link.label">
                            <a
                                v-if="link.href"
                                :href="link.href"
                                target="_blank"
                                rel="noopener noreferrer"
                                :aria-label="`${link.label} (opens in a new tab)`"
                                class="group text-aq-ink-soft hover:text-aq-ink focus-visible:outline-aq-accent inline-flex items-center gap-1.5 rounded-lg py-3 text-sm font-medium transition-colors duration-200 hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                            >
                                {{ link.label }}
                                <ArrowUpRight
                                    class="text-aq-ink-muted group-hover:text-aq-accent size-3.5 transition-[color,transform] duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transform-none"
                                    aria-hidden="true"
                                />
                            </a>
                            <span
                                v-else
                                :title="`${link.label} — page coming soon`"
                                class="text-aq-ink-muted inline-flex cursor-default items-center py-3 text-sm font-medium"
                            >
                                {{ link.label }}
                            </span>
                        </li>
                    </ul>
                </nav>
            </div>

            <div
                class="border-aq-line mt-10 flex flex-col items-center justify-between gap-5 border-t pt-6 text-center sm:flex-row sm:text-left"
            >
                <p class="text-aq-ink-muted text-xs">
                    © {{ year }} AquaShield Restoration USA · Licensed &amp; insured · Direct
                    insurance billing
                </p>
                <SocialLinks variant="marketing" />
            </div>
        </div>
    </footer>
</template>
