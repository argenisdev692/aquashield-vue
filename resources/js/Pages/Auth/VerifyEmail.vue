<script setup lang="ts">
/**
 * Verification prompt for a signed-in, unverified user. No "back to sign in":
 * `/login` would bounce back, so signing out is the escape hatch.
 */
import { shallowRef } from 'vue';
import { Head, router } from '@inertiajs/vue3';
import AuthLayout from '@/layouts/AuthLayout.vue';
import AppButton from '@/Components/Forms/AppButton.vue';
import { useLogout } from '@/lib/auth';

const { status = null, email = null } = defineProps<{
    status?: string | null;
    email?: string | null;
}>();

const resending = shallowRef(false);
const logout = useLogout();

const resend = (): void => {
    if (resending.value) {
        return;
    }

    router.post(
        '/email/verification-notification',
        {},
        {
            preserveScroll: true,
            onStart: () => {
                resending.value = true;
            },
            onFinish: () => {
                resending.value = false;
            },
        },
    );
};
</script>

<template>
    <AuthLayout title="Verify your email" subtitle="One more step before you continue" width="md">
        <Head title="Verify your email" />

        <p
            v-if="status === 'verification-link-sent'"
            role="status"
            class="border-aq-accent/40 bg-aq-accent/10 text-aq-ink mb-4 rounded-md border px-3 py-2.5 text-sm font-medium"
        >
            A new verification link is on its way.
        </p>

        <p class="text-aq-ink-muted text-sm leading-relaxed">
            We sent a verification link to
            <span class="text-aq-ink font-semibold">{{ email ?? 'your inbox' }}</span
            >. Open it to activate your account, then come back to this tab.
        </p>

        <form class="mt-5" @submit.prevent="resend">
            <AppButton type="submit" shine class="h-11 w-full" :loading="resending">
                Resend verification email
            </AppButton>
        </form>

        <div class="border-aq-line mt-5 border-t pt-4 text-center">
            <button
                type="button"
                class="text-aq-ink-muted hover:text-aq-ink focus-visible:outline-aq-accent rounded-sm text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                @click="logout()"
            >
                Wrong account? Sign out
            </button>
        </div>
    </AuthLayout>
</template>
