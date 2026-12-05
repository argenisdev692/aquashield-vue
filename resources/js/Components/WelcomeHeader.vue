<script setup lang="ts">
/**
 * Fixed entry header: transparent over the hero, glass once the page scrolls or
 * the mobile panel is open. The panel is not a focus trap, so Escape is heard on
 * the document while it is open.
 */
import MotionToggle from '@/Components/MotionToggle.vue';
import { computed, onWatcherCleanup, shallowRef, useTemplateRef, watch } from 'vue';
import { Link } from '@inertiajs/vue3';
import { useWindowScroll } from '@vueuse/core';
import { Menu, Phone, X } from '@lucide/vue';
import { cn } from '@/lib/utils';

const { company } = defineProps<{ company: Modules.CompanyData.Data.CompanyBrandingDto }>();

/* Bound, not a literal `src`: Vite treats a literal public path as a module. */
const mark = '/img/logo-mark.webp';

const brand = computed(() => {
    const [first = '', ...rest] = company.name.trim().split(/\s+/);

    return { first, rest: rest.join(' ') };
});

/* Dependency-free US format: the public page must not pull the phone metadata. */
const phoneLabel = computed(() => {
    const phone = company.phone ?? '';
    const digits = phone.replace(/\D/g, '');
    const national = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits;

    return national.length === 10
        ? `(${national.slice(0, 3)}) ${national.slice(3, 6)}-${national.slice(6)}`
        : phone;
});

const links = computed(() => [
    ...(company.phone
        ? [{ href: `tel:${company.phone}`, label: 'Dispatch line', inApp: false }]
        : []),
    { href: '#paths-heading', label: 'Workspace', inApp: false },
    { href: '/login', label: 'Sign in', inApp: true },
]);

const { y } = useWindowScroll();
const menuOpen = shallowRef(false);
const solid = computed(() => y.value > 16 || menuOpen.value);
const menuButton = useTemplateRef('menuButton');

const onKeydown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
        menuOpen.value = false;
        menuButton.value?.focus();
    }
};

watch(menuOpen, (open) => {
    if (!open) {
        return;
    }

    document.addEventListener('keydown', onKeydown);
    onWatcherCleanup(() => document.removeEventListener('keydown', onKeydown));
});

const navLink =
    'text-aq-ink-soft hover:bg-aq-elevated/50 hover:text-aq-ink focus-visible:outline-aq-accent rounded-lg px-3 py-2 text-sm transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none';
</script>

<template>
    <header
        :class="
            cn(
                'fixed inset-x-0 top-0 z-50 border-b transition-[background-color,border-color,box-shadow,backdrop-filter] duration-300 ease-out motion-reduce:transition-none',
                solid
                    ? 'aq-glass border-aq-line bg-aq-void/75 shadow-aq-void/40 shadow-lg backdrop-blur-md'
                    : 'border-transparent bg-transparent',
            )
        "
    >
        <a
            href="#main"
            class="focus:bg-aq-accent focus:text-aq-void sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-10 focus:rounded-lg focus:px-4 focus:py-2 focus:text-sm focus:font-semibold"
        >
            Skip to content
        </a>

        <div
            class="mx-auto flex h-18 max-w-6xl items-center justify-between gap-6 px-6 sm:px-8 lg:px-12"
        >
            <Link
                href="/"
                :aria-label="`${company.name} — home`"
                class="group focus-visible:outline-aq-accent flex shrink-0 items-center gap-3 rounded-lg transition-opacity duration-200 hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-4 motion-reduce:transition-none"
            >
                <span
                    class="aq-logo-shine aq-logo-shine-mark transition-transform duration-200 group-hover:-translate-y-0.5 motion-reduce:transform-none motion-reduce:transition-none"
                >
                    <img
                        :src="mark"
                        alt=""
                        width="358"
                        height="402"
                        class="h-9 w-auto shrink-0 object-contain"
                    />
                </span>
                <span class="flex flex-col leading-none">
                    <span class="text-aq-ink text-base font-bold tracking-tight">
                        {{ brand.first }}
                    </span>
                    <span
                        v-if="brand.rest"
                        class="text-aq-ink-muted mt-0.5 text-xs font-medium tracking-[0.16em] uppercase"
                    >
                        {{ brand.rest }}
                    </span>
                </span>
            </Link>

            <div class="flex items-center gap-2 sm:gap-3">
                <MotionToggle class="text-aq-ink-soft" />
                <a
                    v-if="company.phone"
                    :href="`tel:${company.phone}`"
                    :class="[navLink, 'hidden items-center gap-2 font-semibold sm:inline-flex']"
                >
                    <Phone class="text-aq-accent size-4" aria-hidden="true" />
                    {{ phoneLabel }}
                </a>
                <a
                    href="#paths-heading"
                    :class="[navLink, 'hidden items-center font-medium md:inline-flex']"
                >
                    Workspace
                </a>
                <Link
                    href="/login"
                    class="bg-aq-accent text-aq-void hover:bg-aq-accent-soft hover:shadow-aq-accent/30 active:bg-aq-accent-deep focus-visible:outline-aq-accent hidden rounded-lg px-4 py-2.5 text-sm font-semibold transition-[background-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 active:translate-y-0 motion-reduce:transform-none motion-reduce:transition-none sm:inline-flex"
                >
                    Sign in
                </Link>
                <button
                    ref="menuButton"
                    type="button"
                    class="border-aq-line text-aq-ink hover:bg-aq-elevated/50 focus-visible:outline-aq-accent inline-flex size-10 items-center justify-center rounded-lg border transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none md:hidden"
                    :aria-expanded="menuOpen"
                    aria-controls="welcome-mobile-nav"
                    :aria-label="menuOpen ? 'Close menu' : 'Open menu'"
                    @click="menuOpen = !menuOpen"
                >
                    <X v-if="menuOpen" class="size-5" aria-hidden="true" />
                    <Menu v-else class="size-5" aria-hidden="true" />
                </button>
            </div>
        </div>

        <!-- `v-show` keeps the `aria-controls` target in the document. -->
        <div
            v-show="menuOpen"
            id="welcome-mobile-nav"
            class="border-aq-line bg-aq-void/95 border-t backdrop-blur-xl md:hidden"
        >
            <nav aria-label="Mobile" class="mx-auto max-w-6xl px-6 py-4">
                <ul class="flex flex-col gap-1">
                    <li v-for="link in links" :key="link.href">
                        <component
                            :is="link.inApp ? Link : 'a'"
                            :href="link.href"
                            :class="[navLink, 'block py-2.5 font-medium']"
                            @click="menuOpen = false"
                        >
                            {{ link.label }}
                        </component>
                    </li>
                </ul>
            </nav>
        </div>
    </header>
</template>
