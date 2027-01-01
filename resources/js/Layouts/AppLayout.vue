<script setup lang="ts">
/**
 * App shell — rail, header, palette. A persistent Inertia layout: it survives
 * navigation, so the sidebar, palette and idle clock are not rebuilt per page.
 * Every page shares the gradient water behind its title.
 * Pages render their own `<Head>` and `<PageHeader>`.
 */
import { computed, shallowRef, useId, useTemplateRef } from 'vue';
import { usePage } from '@inertiajs/vue3';
import { useEventListener } from '@vueuse/core';
import { Menu, Search } from '@lucide/vue';
import AppFooter from '@/Components/AppFooter.vue';
import AppSidebar from '@/Components/AppSidebar.vue';
import AqWaveBackground from '@/Components/AqWaveBackground.vue';
import BrandLockup from '@/Components/BrandLockup.vue';
import CommandPalette from '@/Components/CommandPalette.vue';
import CookieConsentBanner from '@/Components/CookieConsentBanner.vue';
import CursorOrb from '@/Components/CursorOrb.vue';
import FlashToaster from '@/Components/FlashToaster.vue';
import HeaderFeeds from '@/Components/HeaderFeeds.vue';
import MotionToggle from '@/Components/MotionToggle.vue';
import SessionIdleWarning from '@/Components/SessionIdleWarning.vue';
import SignOutDialog from '@/Components/SignOutDialog.vue';
import ThemeToggle from '@/Components/ThemeToggle.vue';
import { useRouteFocus } from '@/lib/route-focus';
import { useAppCommands } from './useAppCommands';

const page = usePage();
const navOpen = shallowRef(false);
const paletteOpen = shallowRef(false);
const navPanelId = useId();

const currentPath = computed(() => page.url.split('?')[0] ?? '/');
const confirmingSignOut = shallowRef(false);
const commands = useAppCommands(() => {
    confirmingSignOut.value = true;
});

const main = useTemplateRef<HTMLElement>('main');
useRouteFocus(
    () => main.value,
    () => page.url,
);

const BLOCKING_OVERLAYS =
    '[data-slot="dialog-content"], [data-slot="sheet-content"], [data-session-idle]';

useEventListener(window, 'keydown', (event: KeyboardEvent) => {
    if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'k') {
        return;
    }

    // Never hijack typing, a key repeat, or another modal (idle warning).
    const target = event.target;
    const editing =
        target instanceof HTMLElement &&
        (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

    if (
        event.repeat ||
        (editing && !paletteOpen.value) ||
        document.querySelector(BLOCKING_OVERLAYS)
    ) {
        return;
    }

    event.preventDefault();
    paletteOpen.value = !paletteOpen.value;
});
</script>

<template>
    <div
        class="aq-canvas bg-surface-50 text-surface-700 dark:bg-surface-950 dark:text-surface-0 mx-auto flex min-h-dvh w-full max-w-384 overflow-x-clip"
    >
        <a
            href="#main"
            class="bg-surface-0 text-surface-900 dark:bg-surface-900 dark:text-surface-0 sr-only rounded-lg px-4 py-2 text-sm font-medium focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50"
        >
            Skip to content
        </a>

        <AppSidebar v-model:open="navOpen" :current-path="currentPath" :panel-id="navPanelId" />

        <div data-consent-clearance class="flex min-w-0 flex-1 flex-col">
            <header
                class="bg-surface-0/70 md:bg-surface-0/55 dark:bg-surface-950/65 sticky top-0 z-40 backdrop-blur-xl"
            >
                <div
                    class="mx-auto flex h-16 w-full max-w-7xl items-center gap-2 px-4 sm:gap-3 sm:px-6 lg:px-8"
                >
                    <button
                        type="button"
                        class="text-surface-700 hover:bg-surface-100 focus-visible:outline-aq-focus dark:text-surface-100 dark:hover:bg-surface-800 -ms-1 grid size-10 shrink-0 place-items-center rounded-lg transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none lg:hidden"
                        aria-label="Open navigation"
                        :aria-controls="navPanelId"
                        :aria-expanded="navOpen"
                        @click="navOpen = true"
                    >
                        <Menu class="size-4" aria-hidden="true" />
                    </button>

                    <BrandLockup class="min-w-0 lg:hidden" name-class="hidden sm:flex" />

                    <button
                        type="button"
                        class="border-content-border bg-surface-0 text-surface-500 hover:bg-surface-100 focus-visible:outline-aq-focus dark:bg-surface-800/60 dark:text-surface-300 dark:hover:bg-surface-800 hidden h-10 w-full max-w-md min-w-0 flex-1 items-center gap-2.5 rounded-lg border px-3 text-left text-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none md:flex"
                        aria-label="Open command palette"
                        aria-keyshortcuts="Control+K Meta+K"
                        @click="paletteOpen = true"
                    >
                        <Search class="size-4 shrink-0" aria-hidden="true" />
                        <span class="truncate">Search…</span>
                        <kbd
                            class="border-surface-200 bg-surface-50 text-surface-600 dark:border-surface-700 dark:bg-surface-900 dark:text-surface-300 ml-auto inline-flex h-5 shrink-0 items-center rounded border px-1.5 font-sans text-xs font-medium"
                        >
                            Ctrl K
                        </kbd>
                    </button>

                    <div class="ms-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
                        <button
                            type="button"
                            class="text-surface-700 hover:bg-surface-100 focus-visible:outline-aq-focus dark:text-surface-100 dark:hover:bg-surface-800 grid size-9 place-items-center rounded-lg transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none md:hidden"
                            aria-label="Open command palette"
                            aria-keyshortcuts="Control+K Meta+K"
                            @click="paletteOpen = true"
                        >
                            <Search class="size-4" aria-hidden="true" />
                        </button>
                        <HeaderFeeds />
                        <MotionToggle />
                        <ThemeToggle />
                    </div>
                </div>
            </header>

            <!-- Its own stacking context: the wave stays behind the page and under the header. -->
            <div class="relative isolate flex flex-1 flex-col">
                <AqWaveBackground />
                <!-- One content width at every rail state; tables scroll inside their card. -->
                <main
                    id="main"
                    ref="main"
                    tabindex="-1"
                    class="mx-auto w-full max-w-7xl min-w-0 flex-1 px-4 py-8 sm:px-6 lg:px-8"
                >
                    <slot />
                </main>
            </div>

            <AppFooter social />
        </div>

        <SessionIdleWarning
            v-if="page.props.authIdle"
            :warn-after-seconds="page.props.authIdle.warnAfterSeconds"
            :grace-seconds="page.props.authIdle.graceSeconds"
            :keep-alive-endpoint="page.props.authIdle.keepAliveEndpoint"
            :logout-endpoint="page.props.authIdle.logoutEndpoint"
        />

        <CommandPalette v-model:open="paletteOpen" :commands="commands" />
        <SignOutDialog v-model:open="confirmingSignOut" />
        <CookieConsentBanner />
        <CursorOrb />
        <FlashToaster />
    </div>
</template>
