<script setup lang="ts">
/** Branded shell for the Fortify screens. Always dark, with its own scope. */
import MotionToggle from '@/Components/MotionToggle.vue';
import { Link, usePage } from '@inertiajs/vue3';
import { cn } from '@/lib/utils';
import AppFooter from '@/Components/AppFooter.vue';
import CookieConsentBanner from '@/Components/CookieConsentBanner.vue';
import CursorOrb from '@/Components/CursorOrb.vue';
import SessionIdleWarning from '@/Components/SessionIdleWarning.vue';

const {
    title,
    subtitle = undefined,
    width = 'sm',
    align = 'center',
} = defineProps<{
    title: string;
    subtitle?: string;
    width?: 'sm' | 'md';
    /** `start` pins the column so multi-step screens do not jump between steps. */
    align?: 'center' | 'start';
}>();

// ConfirmPassword and VerifyEmail are authenticated but use this shell.
const page = usePage();
</script>

<template>
    <div
        data-consent-clearance
        :class="
            cn(
                'dark bg-aq-void relative isolate flex min-h-svh w-full flex-col items-center overflow-x-hidden overflow-y-auto px-6 scheme-dark',
                align === 'start'
                    ? 'justify-start gap-10 pt-10 pb-6 sm:pt-14'
                    : 'justify-center-safe py-10',
            )
        "
    >
        <div aria-hidden="true" class="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
            <div
                class="bg-aq-accent/10 absolute -top-40 left-1/2 hidden h-120 w-3xl -translate-x-1/2 rounded-full opacity-50 blur-[120px] sm:block"
            />
            <div class="aq-grid-overlay absolute inset-0" />
        </div>

        <MotionToggle class="text-aq-ink-soft absolute top-3 right-3" />

        <main
            id="main"
            tabindex="-1"
            :class="cn('w-full focus:outline-none', width === 'md' ? 'max-w-md' : 'max-w-sm')"
        >
            <div class="mb-6 flex justify-center">
                <Link
                    href="/"
                    class="group focus-visible:outline-aq-accent flex items-center rounded-lg transition-opacity duration-200 hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-4"
                    aria-label="AquaShield Restoration USA — home"
                >
                    <span
                        class="aq-logo-shine transition-transform duration-200 group-hover:-translate-y-0.5 motion-reduce:transform-none motion-reduce:transition-none"
                    >
                        <!-- Intrinsic asset size, so decoding does not shift layout. -->
                        <img
                            src="/img/logo-white.webp"
                            alt=""
                            width="684"
                            height="724"
                            class="h-24 w-auto shrink-0 object-contain"
                        />
                    </span>
                </Link>
            </div>

            <div
                class="border-aq-line bg-aq-elevated/45 text-aq-ink-soft rounded-2xl border p-6 shadow-xl sm:p-7"
            >
                <div class="text-center">
                    <h1 class="text-aq-ink text-xl font-semibold">{{ title }}</h1>
                    <p v-if="subtitle" class="text-aq-ink-muted mt-1 text-sm">{{ subtitle }}</p>
                </div>
                <div class="mt-6"><slot /></div>
            </div>
        </main>

        <AppFooter
            social
            :class="cn('w-full max-w-6xl', align === 'start' ? 'mt-auto' : 'mt-10')"
        />
        <CookieConsentBanner />
        <CursorOrb />
        <SessionIdleWarning
            v-if="page.props.authIdle"
            :warn-after-seconds="page.props.authIdle.warnAfterSeconds"
            :grace-seconds="page.props.authIdle.graceSeconds"
            :keep-alive-endpoint="page.props.authIdle.keepAliveEndpoint"
            :logout-endpoint="page.props.authIdle.logoutEndpoint"
        />
    </div>
</template>
