<script setup lang="ts">
/**
 * Second factor after a password login: a TOTP code or a single-use recovery
 * code. One form per transport, so the unused key never leaves the browser.
 */
import { shallowRef } from 'vue';
import { Head, Link } from '@inertiajs/vue3';
import AuthLayout from '@/layouts/AuthLayout.vue';
import AppButton from '@/Components/Forms/AppButton.vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import OtpField from '@/Components/Forms/OtpField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import { useZodForm } from '@/lib/forms';
import { recoveryCodeSchema, twoFactorCodeSchema } from '@/Modules/Auth/schemas/twoFactor';

const mode = shallowRef<'code' | 'recovery'>('code');

const {
    form: codeForm,
    errors: codeErrors,
    submit: submitCode,
    submitAttempts: codeAttempts,
    touch: touchCode,
    clearError: clearCodeError,
} = useZodForm({ initial: { code: '' }, schema: twoFactorCodeSchema });

const {
    form: recoveryForm,
    errors: recoveryErrors,
    submit: submitRecovery,
    submitAttempts: recoveryAttempts,
    touch: touchRecovery,
    clearError: clearRecoveryError,
} = useZodForm({ initial: { recovery_code: '' }, schema: recoveryCodeSchema });

const fieldLabels = { code: 'Authentication code', recovery_code: 'Recovery code' };

const verifyCode = (): void =>
    submitCode(() => codeForm.post('/two-factor-challenge', { preserveScroll: true }));
const verifyRecovery = (): void =>
    submitRecovery(() => recoveryForm.post('/two-factor-challenge', { preserveScroll: true }));

const switchMode = (): void => {
    codeForm.clearErrors();
    recoveryForm.clearErrors();
    mode.value = mode.value === 'code' ? 'recovery' : 'code';
};
</script>

<template>
    <AuthLayout
        title="Two-factor authentication"
        :subtitle="
            mode === 'code'
                ? 'Enter the six-digit code from your authenticator app'
                : 'Enter one of the recovery codes you saved when you enrolled'
        "
        width="md"
        align="start"
    >
        <Head title="Two-factor authentication" />

        <form
            v-if="mode === 'code'"
            class="flex flex-col gap-4"
            novalidate
            @submit.prevent="verifyCode"
        >
            <FormErrorSummary
                :errors="codeErrors"
                :labels="fieldLabels"
                :submit-attempts="codeAttempts"
            />
            <OtpField
                v-model="codeForm.code"
                label="Authentication code"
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
        </form>

        <form v-else class="flex flex-col gap-4" novalidate @submit.prevent="verifyRecovery">
            <FormErrorSummary
                :errors="recoveryErrors"
                :labels="fieldLabels"
                :submit-attempts="recoveryAttempts"
            />
            <TextField
                v-model="recoveryForm.recovery_code"
                label="Recovery code"
                name="recovery_code"
                hint="Each code works once. Enter it exactly as you saved it, dash included."
                autocomplete="off"
                required
                autofocus
                :error="recoveryErrors.recovery_code"
                @update:model-value="clearRecoveryError('recovery_code')"
                @blur="touchRecovery('recovery_code')"
            />
            <AppButton type="submit" class="w-full" :loading="recoveryForm.processing">
                Verify and sign in
            </AppButton>
        </form>

        <div class="border-aq-line mt-5 flex flex-col items-center gap-2 border-t pt-4 text-sm">
            <button
                type="button"
                class="text-aq-accent hover:text-aq-accent-soft focus-visible:outline-aq-accent rounded-sm text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                @click="switchMode"
            >
                {{ mode === 'code' ? 'Use a recovery code' : 'Use your authenticator app' }}
            </button>
            <Link
                href="/login"
                class="text-aq-ink-muted hover:text-aq-ink text-sm transition-colors duration-150"
            >
                Back to sign in
            </Link>
        </div>
    </AuthLayout>
</template>
