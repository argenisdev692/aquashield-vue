<script setup lang="ts">
/** Where this page sits: links up the tree, then the current page as text. */
import { Link } from '@inertiajs/vue3';
import { ChevronRight, House } from '@lucide/vue';

const { trail } = defineProps<{ trail: ReadonlyArray<{ label: string; href?: string }> }>();
</script>

<template>
    <nav aria-label="Breadcrumb" class="mb-3">
        <ol
            class="text-surface-600 dark:text-surface-300 flex flex-wrap items-center gap-1.5 text-sm"
        >
            <li aria-hidden="true">
                <House class="text-aq-accent-deep dark:text-aq-accent size-4" />
            </li>
            <li
                v-for="(entry, index) in trail"
                :key="entry.label"
                class="flex items-center gap-1.5"
            >
                <ChevronRight v-if="index > 0" class="size-3.5" aria-hidden="true" />
                <span
                    v-if="entry.href === undefined"
                    aria-current="page"
                    class="text-surface-900 dark:text-surface-0 font-medium"
                >
                    {{ entry.label }}
                </span>
                <Link
                    v-else
                    :href="entry.href"
                    class="hover:text-surface-900 focus-visible:outline-aq-focus dark:hover:text-surface-0 rounded-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                >
                    {{ entry.label }}
                </Link>
            </li>
        </ol>
    </nav>
</template>
