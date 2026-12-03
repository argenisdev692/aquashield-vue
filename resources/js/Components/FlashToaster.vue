<script setup lang="ts">
/**
 * The one toast region, top right. It shows the redirect-flashed status or
 * error, which stays in view wherever the user has scrolled. Mounted once, by
 * the persistent `AppLayout`. A confirmation leaves after five seconds (hover or
 * focus holds it); an error stays until it is closed.
 */
import { onMounted, watch } from 'vue';
import { usePage } from '@inertiajs/vue3';
import { CircleCheck, CircleX } from '@lucide/vue';
import { Toaster, toast } from 'vue-sonner';
import 'vue-sonner/style.css';
import { statusMessage } from '@/lib/auth';
import { useTheme } from '@/lib/theme';

const TOAST_MS = 5_000;

const SURFACE = {
    background: 'var(--card)',
    borderColor: 'var(--border)',
    color: 'var(--foreground)',
};

const page = usePage<{ flash?: { status?: string | null; error?: string | null } }>();
const { isDark } = useTheme();

// After mount, so the Toaster is already listening when the first flash is shown.
onMounted(() => {
    watch(
        () => page.props.flash,
        (flash) => {
            const status = statusMessage(flash?.status ?? null);

            if (status !== null) {
                toast.success(status);
            }

            if (flash?.error) {
                // A failure must not vanish before it is read.
                toast.error(flash.error, { duration: Number.POSITIVE_INFINITY });
            }
        },
        { immediate: true },
    );
});
</script>

<template>
    <Toaster
        position="top-right"
        close-button
        :duration="TOAST_MS"
        :theme="isDark ? 'dark' : 'light'"
        :toast-options="{ style: SURFACE }"
    >
        <template #success-icon>
            <CircleCheck class="text-aq-success-strong size-4" aria-hidden="true" />
        </template>
        <template #error-icon>
            <CircleX class="text-aq-danger-strong size-4" aria-hidden="true" />
        </template>
    </Toaster>
</template>
