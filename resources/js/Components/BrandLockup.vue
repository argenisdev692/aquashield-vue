<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { Link } from '@inertiajs/vue3';
import { cn } from '@/lib/utils';
import BrandMark from '@/Components/BrandMark.vue';

const {
    compact = false,
    nameClass = undefined,
    class: className = undefined,
} = defineProps<{
    /** Mark only, for the collapsed rail. */
    compact?: boolean;
    nameClass?: HTMLAttributes['class'];
    class?: HTMLAttributes['class'];
}>();
</script>

<template>
    <Link
        href="/dashboard"
        aria-label="AquaShield Restoration LLC dashboard"
        :class="
            cn(
                'group focus-visible:outline-aq-focus flex min-w-0 items-center gap-2.5 rounded-lg transition-opacity duration-150 hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none',
                className,
            )
        "
    >
        <BrandMark :compact="compact" />
        <span v-if="!compact" :class="cn('flex min-w-0 flex-col leading-none', nameClass)">
            <span
                class="text-surface-900 dark:text-surface-0 truncate text-[0.8125rem] font-bold tracking-tight"
            >
                AquaShield
            </span>
            <span
                class="text-surface-500 dark:text-surface-300 mt-0.5 truncate text-[0.625rem] font-medium tracking-[0.14em] uppercase"
            >
                Restoration LLC
            </span>
        </span>
    </Link>
</template>
