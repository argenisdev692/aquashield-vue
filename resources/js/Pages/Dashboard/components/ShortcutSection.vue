<script setup lang="ts">
/** A titled grid of navigation destinations. */
import { useId } from 'vue';
import { Link } from '@inertiajs/vue3';
import { ArrowRight } from '@lucide/vue';
import type { NavItem } from '@/lib/navigation';

defineProps<{ title: string; items: readonly NavItem[] }>();

const headingId = useId();
</script>

<template>
    <section :aria-labelledby="headingId">
        <h2
            :id="headingId"
            class="text-surface-600 dark:text-surface-300 mb-2 text-xs font-semibold tracking-wide uppercase"
        >
            {{ title }}
        </h2>
        <ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            <li v-for="item in items" :key="item.href">
                <Link
                    :href="item.href"
                    class="group border-aq-content-line bg-aq-card hover:bg-aq-card-hover focus-visible:outline-aq-focus flex h-full items-center gap-3 rounded-xl border p-4 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                >
                    <span
                        class="bg-aq-accent/10 text-aq-accent-text grid size-10 shrink-0 place-items-center rounded-lg"
                    >
                        <component :is="item.icon" class="size-5" aria-hidden="true" />
                    </span>
                    <span
                        class="text-surface-900 dark:text-surface-0 min-w-0 flex-1 text-sm font-semibold"
                    >
                        {{ item.label }}
                    </span>
                    <ArrowRight
                        class="text-surface-400 size-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transition-none"
                        aria-hidden="true"
                    />
                </Link>
            </li>
        </ul>
    </section>
</template>
