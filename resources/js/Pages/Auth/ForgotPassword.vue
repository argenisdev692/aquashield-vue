<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
import AuthLayout from '@/layouts/AuthLayout.vue';
import AppButton from '@/Components/Forms/AppButton.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import TextField from '@/Components/Forms/TextField.vue';
import { useFocusFirstInvalid, useZodForm } from '@/lib/forms';
import { useFormFailure } from '@/Modules/Auth/composables/useFormFailure';
import { forgotPasswordSchema } from '@/Modules/Auth/schemas/password';

const { status = null } = defineProps<{ status?: string | null }>();

const { form, errors, submit, submitAttempts, touch, clearError } = useZodForm({
    initial: { email: '' },
    schema: forgotPasswordSchema,
});
useFocusFirstInvalid(submitAttempts, errors);

const { failure, handlers } = useFormFailure();

const send = (): void => submit(() => form.post('/forgot-password', handlers));
</script>

<template>
    <AuthLayout title="Reset password" subtitle="We'll email you a reset link">
        <Head title="Forgot password" />

        <p
            v-if="status"
            role="status"
            class="border-aq-accent/40 bg-aq-accent/10 text-aq-ink mb-4 rounded-lg border px-3 py-2.5 text-sm"
        >
            {{ status }}
        </p>

        <form class="flex flex-col gap-4" novalidate @submit.prevent="send">
            <FormAlert :message="failure" />
            <TextField
                v-model="form.email"
                label="Email"
                name="email"
                type="email"
                autocomplete="username"
                required
                autofocus
                :error="errors.email"
                @update:model-value="clearError('email')"
                @blur="touch('email')"
            />
            <AppButton type="submit" class="w-full" :loading="form.processing">
                Email password reset link
            </AppButton>
        </form>

        <p class="text-aq-ink-muted mt-4 text-center text-sm">
            <Link
                href="/login"
                class="text-aq-accent-text focus-visible:outline-aq-accent underline-offset-4 transition-colors duration-150 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
            >
                Back to sign in
            </Link>
        </p>
    </AuthLayout>
</template>
