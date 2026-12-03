<script lang="ts">
const LEGAL_LINKS = [
    { label: 'Privacy Policy', href: 'https://aquashieldrestorationusa.com/privacy-policy' },
    {
        label: 'Terms & Conditions',
        href: 'https://aquashieldrestorationusa.com/terms-and-conditions',
    },
] as const;

const FOOTER_YEAR = new Date().getFullYear();
</script>

<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import SocialLinks from '@/Components/SocialLinks.vue';

const { social = true, class: className = undefined } = defineProps<{
    social?: boolean;
    class?: HTMLAttributes['class'];
}>();
</script>

<template>
    <footer :class="className">
        <div
            class="text-surface-500 dark:text-surface-300 mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-3 px-4 py-6 text-xs sm:flex-row sm:px-6 lg:px-8"
        >
            <p>© {{ FOOTER_YEAR }} AquaShield Restoration USA · All rights reserved</p>
            <div class="flex flex-wrap items-center justify-center gap-x-5 gap-y-3">
                <nav aria-label="Legal" class="flex items-center gap-4">
                    <a
                        v-for="link in LEGAL_LINKS"
                        :key="link.label"
                        :href="link.href"
                        target="_blank"
                        rel="noopener noreferrer"
                        :aria-label="`${link.label} (opens in a new tab)`"
                        class="hover:text-surface-700 focus-visible:outline-aq-focus dark:hover:text-surface-200 rounded-md font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                    >
                        {{ link.label }}
                    </a>
                </nav>
                <template v-if="social">
                    <span
                        aria-hidden="true"
                        class="bg-surface-200 dark:bg-surface-700 hidden h-4 w-px sm:block"
                    />
                    <SocialLinks />
                </template>
            </div>
        </div>
    </footer>
</template>
