<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import AuthLayout from '@/layouts/AuthLayout.vue';
import AppButton from '@/Components/Forms/AppButton.vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import PasswordField from '@/Components/Forms/PasswordField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import { PASSWORD_HINT, PASSWORD_MAX_LENGTH } from '@/lib/auth';
import { useZodForm } from '@/lib/forms';
import { resetPasswordSchema } from '@/Modules/Auth/schemas/password';

const { email = null, token } = defineProps<{ email?: string | null; token: string }>();

const { form, errors, submit, submitAttempts, touch, clearError } = useZodForm({
    initial: { token, email: email ?? '', password: '', password_confirmation: '' },
    schema: resetPasswordSchema,
});

const fieldLabels = {
    token: 'Token',
    email: 'Email',
    password: 'New password',
    password_confirmation: 'Confirm password',
};

const reset = (): void =>
    submit(() =>
        form.post('/reset-password', {
            onFinish: () => form.reset('password', 'password_confirmation'),
        }),
    );
</script>

<template>
    <AuthLayout title="Reset password" subtitle="Choose a new password">
        <Head title="Reset password" />

        <form class="flex flex-col gap-4" novalidate @submit.prevent="reset">
            <FormErrorSummary
                :errors="errors"
                :labels="fieldLabels"
                :submit-attempts="submitAttempts"
            />
            <TextField
                v-model="form.email"
                label="Email"
                name="email"
                type="email"
                autocomplete="username"
                required
                :error="errors.email"
                @update:model-value="clearError('email')"
                @blur="touch('email')"
            />
            <PasswordField
                v-model="form.password"
                label="New password"
                name="password"
                autocomplete="new-password"
                required
                :hint="PASSWORD_HINT"
                :maxlength="PASSWORD_MAX_LENGTH"
                :error="errors.password"
                @update:model-value="clearError('password')"
                @blur="touch('password')"
            />
            <PasswordField
                v-model="form.password_confirmation"
                label="Confirm password"
                name="password_confirmation"
                autocomplete="new-password"
                required
                :maxlength="PASSWORD_MAX_LENGTH"
                :error="errors.password_confirmation"
                @update:model-value="clearError('password_confirmation')"
                @blur="touch('password_confirmation')"
            />
            <AppButton type="submit" class="w-full" :loading="form.processing">
                Reset password
            </AppButton>
        </form>
    </AuthLayout>
</template>
