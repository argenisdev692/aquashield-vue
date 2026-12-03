<script setup lang="ts">
/**
 * The server-driven half of the email-code transport: `OneTimePasswordLogin`
 * redirects here when the send is not an XHR, so it must work on its own.
 */
import { computed } from 'vue';
import { Head, Link } from '@inertiajs/vue3';
import { ArrowLeft } from '@lucide/vue';
import AuthLayout from '@/layouts/AuthLayout.vue';
import AppButton from '@/Components/Forms/AppButton.vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import OtpField from '@/Components/Forms/OtpField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import { useZodForm } from '@/lib/forms';
import { otpCodeSchema, otpEmailSchema } from '@/Modules/Auth/schemas/otp';

const { email = null, status = null } = defineProps<{
    email?: string | null;
    status?: string | null;
}>();

const onCodeStep = computed(() => typeof email === 'string' && email !== '');

const {
    form: emailForm,
    errors: emailErrors,
    submit: submitEmail,
    submitAttempts: emailAttempts,
    touch: touchEmail,
    clearError: clearEmailError,
} = useZodForm({ initial: { email: '' }, schema: otpEmailSchema });

const {
    form: codeForm,
    errors: codeErrors,
    submit: submitCode,
    submitAttempts: codeAttempts,
    touch: touchCode,
    clearError: clearCodeError,
} = useZodForm({ initial: { code: '' }, schema: otpCodeSchema });

const fieldLabels = { email: 'Email', code: 'Sign-in code' };

const send = (): void => submitEmail(() => emailForm.post('/login/otp', { preserveScroll: true }));
const verify = (): void =>
    submitCode(() => codeForm.post('/login/otp/verify', { preserveScroll: true }));
</script>

<template>
    <AuthLayout
        :title="onCodeStep ? 'Check your email' : 'Sign in with an email code'"
        :subtitle="
            onCodeStep
                ? `Enter the code sent to ${email}`
                : 'We will send a six-digit code to your inbox'
        "
        width="md"
        align="start"
    >
        <Head title="Sign in with an email code" />

        <p
            v-if="status"
            role="status"
            class="border-aq-accent/40 bg-aq-accent/10 text-aq-ink mb-4 rounded-md border px-3 py-2.5 text-sm font-medium"
        >
            {{ status }}
        </p>

        <Link
            href="/login"
            class="text-aq-ink-muted hover:text-aq-ink focus-visible:outline-aq-accent mb-4 -ml-1 inline-flex items-center gap-1.5 self-start rounded-md px-1 py-0.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
        >
            <ArrowLeft aria-hidden="true" class="size-4" />
            Back to sign in
        </Link>

        <form v-if="onCodeStep" class="flex flex-col gap-4" novalidate @submit.prevent="verify">
            <FormErrorSummary
                :errors="codeErrors"
                :labels="fieldLabels"
                :submit-attempts="codeAttempts"
            />
            <OtpField
                v-model="codeForm.code"
                label="Sign-in code"
                name="code"
                required
                autofocus
                :error="codeErrors.code"
                @update:model-value="clearCodeError('code')"
                @blur="touchCode('code')"
            />
            <AppButton type="submit" shine class="h-11 w-full" :loading="codeForm.processing">
                Verify and sign in
            </AppButton>
            <!-- `reset` clears the address the controller keeps in the session. -->
            <Link
                href="/login/otp?reset=1"
                class="text-aq-accent hover:text-aq-accent-soft focus-visible:outline-aq-accent self-center rounded-sm text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
            >
                Use a different email
            </Link>
        </form>

        <form v-else class="flex flex-col gap-4" novalidate @submit.prevent="send">
            <FormErrorSummary
                :errors="emailErrors"
                :labels="fieldLabels"
                :submit-attempts="emailAttempts"
            />
            <TextField
                v-model="emailForm.email"
                label="Email"
                name="email"
                type="email"
                autocomplete="username"
                required
                autofocus
                :error="emailErrors.email"
                @update:model-value="clearEmailError('email')"
                @blur="touchEmail('email')"
            />
            <AppButton type="submit" class="w-full" :loading="emailForm.processing">
                Send sign-in code
            </AppButton>
            <p class="text-aq-ink-muted text-xs leading-relaxed">
                The code expires in two minutes. If the address is registered, it arrives in a few
                seconds.
            </p>
        </form>
    </AuthLayout>
</template>
