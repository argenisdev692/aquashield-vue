<script setup lang="ts">
/** Server pagination: the available directions are real links. */
import { computed } from 'vue';
import { Link } from '@inertiajs/vue3';
import { ChevronLeft, ChevronRight } from '@lucide/vue';
import { buttonVariants } from '@/Components/ui/button';

const { currentPage, lastPage, total, previousUrl, nextUrl } = defineProps<{
    currentPage: number;
    lastPage: number;
    total: number;
    previousUrl: string | null;
    nextUrl: string | null;
}>();

const NAV_CLASS = buttonVariants({ variant: 'outline', size: 'sm' });

const directions = computed(() => [
    { label: 'Previous', name: 'Previous page', url: previousUrl, icon: ChevronLeft },
    { label: 'Next', name: 'Next page', url: nextUrl, icon: ChevronRight },
]);
</script>

<template>
    <nav aria-label="Campaign pages" class="flex flex-wrap items-center justify-between gap-3">
        <p class="text-surface-600 dark:text-surface-300 text-sm">
            Page {{ currentPage }} of {{ lastPage }} · {{ total }}
            {{ total === 1 ? 'campaign' : 'campaigns' }}
        </p>
        <div class="flex gap-2">
            <template v-for="direction in directions" :key="direction.label">
                <Link
                    v-if="direction.url !== null"
                    :href="direction.url"
                    preserve-scroll
                    :class="NAV_CLASS"
                    :aria-label="direction.name"
                >
                    <component :is="direction.icon" class="size-3.5" aria-hidden="true" />
                    {{ direction.label }}
                </Link>
                <button
                    v-else
                    type="button"
                    disabled
                    :class="NAV_CLASS"
                    :aria-label="direction.name"
                >
                    <component :is="direction.icon" class="size-3.5" aria-hidden="true" />
                    {{ direction.label }}
                </button>
            </template>
        </div>
    </nav>
</template>
