<script setup lang="ts">
/** Fortify's password-confirmation gate before a sensitive action. */
import { Head } from '@inertiajs/vue3';
import AuthLayout from '@/layouts/AuthLayout.vue';
import AppButton from '@/Components/Forms/AppButton.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import PasswordField from '@/Components/Forms/PasswordField.vue';
import { useLogout } from '@/lib/auth';
import { useFocusFirstInvalid, useZodForm } from '@/lib/forms';
import { useFormFailure } from '@/Modules/Auth/composables/useFormFailure';
import { confirmPasswordSchema } from '@/Modules/Auth/schemas/password';

const { form, errors, submit, submitAttempts, touch, clearError } = useZodForm({
    initial: { password: '' },
    schema: confirmPasswordSchema,
});
useFocusFirstInvalid(submitAttempts, errors);
const logout = useLogout();
const { failure, handlers } = useFormFailure();

const confirm = (): void =>
    submit(() =>
        form.post('/user/confirm-password', {
            ...handlers,
            preserveScroll: true,
            // Never leave the credential in the DOM after an attempt.
            onFinish: () => form.reset('password'),
        }),
    );
</script>

<template>
    <AuthLayout
        title="Confirm your password"
        subtitle="For your security, confirm it to continue"
        width="md"
    >
        <Head title="Confirm password" />

        <form class="flex flex-col gap-4" novalidate @submit.prevent="confirm">
            <FormAlert :message="failure" />
            <PasswordField
                v-model="form.password"
                label="Password"
                name="password"
                required
                autofocus
                :error="errors.password"
                @update:model-value="clearError('password')"
                @blur="touch('password')"
            />
            <AppButton type="submit" shine class="h-11 w-full" :loading="form.processing">
                Confirm
            </AppButton>
        </form>

        <div class="border-aq-line mt-5 border-t pt-4 text-center">
            <button
                type="button"
                class="text-aq-ink-muted hover:text-aq-ink focus-visible:outline-aq-accent rounded-sm text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                @click="logout()"
            >
                Sign out
            </button>
        </div>
    </AuthLayout>
</template>
