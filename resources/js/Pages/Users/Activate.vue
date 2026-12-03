<script setup lang="ts">
/**
 * Public, signed first-time activation. The user only chooses a password. An
 * invalid, expired or used link renders the same shell with an explanation.
 */
import { computed } from 'vue';
import { Head, Link } from '@inertiajs/vue3';
import { Circle, CircleCheck, ShieldCheck } from '@lucide/vue';
import AuthLayout from '@/layouts/AuthLayout.vue';
import AppButton from '@/Components/Forms/AppButton.vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import PasswordField from '@/Components/Forms/PasswordField.vue';
import { PASSWORD_HINT, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '@/lib/auth';
import { useZodForm } from '@/lib/forms';
import { cn } from '@/lib/utils';
import { activateAccountSchema } from '@/Modules/Users/schemas/activation';

defineOptions({ inheritAttrs: false });

const { actionUrl } = defineProps<{
    /** Null until the controller has validated the signature and lifecycle. */
    user: Modules.Users.Data.ActivationUserData | null;
    state: 'ready' | 'expired' | 'invalid' | 'used' | 'superseded';
    message: string;
    actionUrl: string | null;
    expiresInHours: number;
}>();

const { form, errors, submit, submitAttempts, touch, setField } = useZodForm({
    initial: { password: '', password_confirmation: '' },
    schema: activateAccountSchema,
});

const LABELS = ['Very weak', 'Weak', 'Fair', 'Good', 'Strong'];

const strength = computed(() => {
    const value = form.password;

    if (value === '') {
        return { score: 0, label: 'Not set' };
    }

    const score = Math.min(
        4,
        [
            value.length >= PASSWORD_MIN_LENGTH,
            value.length >= PASSWORD_MIN_LENGTH + 4,
            /[A-Z]/.test(value) && /[a-z]/.test(value),
            /\d/.test(value),
            /[^A-Za-z0-9]/.test(value),
        ].filter(Boolean).length,
    );

    return { score, label: LABELS[score] ?? 'Weak' };
});

const longEnough = computed(
    () =>
        form.password.length >= PASSWORD_MIN_LENGTH && form.password.length <= PASSWORD_MAX_LENGTH,
);
const matches = computed(
    () => form.password !== '' && form.password === form.password_confirmation,
);

const rules = computed(() => [
    { met: longEnough.value, text: PASSWORD_HINT },
    { met: matches.value, text: 'Passwords match' },
]);

const barTone = (step: number): string => {
    const { score } = strength.value;

    if (step > score) {
        return 'bg-surface-200 dark:bg-surface-700';
    }

    if (score <= 1) {
        return 'bg-aq-danger';
    }

    return score === 2 ? 'bg-aq-warning' : 'bg-aq-success';
};

const onSubmit = (): void => {
    if (actionUrl !== null) {
        submit(() =>
            form.post(actionUrl, {
                onFinish: () => form.reset('password', 'password_confirmation'),
            }),
        );
    }
};
</script>

<template>
    <AuthLayout
        v-if="state !== 'ready' || actionUrl === null || user === null"
        title="Invitation unavailable"
        :subtitle="user?.email ?? 'Invitation link'"
        width="sm"
    >
        <Head title="Activation link" />
        <div class="text-aq-ink-soft flex flex-col gap-4 text-sm">
            <p
                role="alert"
                class="border-aq-warning/40 bg-aq-warning/10 text-aq-warning rounded-lg border px-3 py-2.5"
            >
                {{ message }}
            </p>
            <p>
                Ask the administrator who created your account to send a new invitation. You can
                also sign in if you already set a password.
            </p>
            <Link
                href="/login"
                class="text-aq-accent hover:text-aq-accent-strong font-medium underline underline-offset-2 transition-colors duration-150 motion-reduce:transition-none"
            >
                Go to sign in
            </Link>
        </div>
    </AuthLayout>

    <AuthLayout
        v-else
        title="Activate your account"
        subtitle="Choose a password to finish setting up"
        width="sm"
    >
        <Head title="Activate account" />

        <div class="border-aq-line/70 bg-aq-void/40 mb-5 rounded-lg border px-3 py-2.5 text-sm">
            <p class="text-aq-ink font-medium">{{ user.name }}</p>
            <p class="text-aq-ink-muted">{{ user.email }}</p>
        </div>

        <form class="flex flex-col gap-4" novalidate @submit.prevent="onSubmit">
            <FormErrorSummary
                :errors="errors"
                :labels="{
                    password: 'Password',
                    password_confirmation: 'Confirm password',
                    invitation: 'Invitation',
                }"
                :submit-attempts="submitAttempts"
            />

            <PasswordField
                label="Password"
                name="password"
                required
                autofocus
                autocomplete="new-password"
                :maxlength="PASSWORD_MAX_LENGTH"
                :hint="PASSWORD_HINT"
                :model-value="form.password"
                :error="errors.password"
                @update:model-value="setField('password', $event)"
                @blur="touch('password')"
            />

            <div class="flex flex-col gap-2">
                <div class="flex items-center gap-1.5" aria-hidden="true">
                    <span
                        v-for="step in 4"
                        :key="step"
                        :class="
                            cn(
                                'h-1.5 flex-1 rounded-full transition-colors duration-150 motion-reduce:transition-none',
                                barTone(step),
                            )
                        "
                    />
                </div>
                <span class="text-aq-ink-muted text-xs" aria-live="polite">
                    Strength: {{ strength.label }}
                </span>
                <ul class="flex flex-col gap-1">
                    <li
                        v-for="rule in rules"
                        :key="rule.text"
                        :class="
                            cn(
                                'flex items-center gap-1.5 text-xs',
                                rule.met ? 'text-aq-success' : 'text-aq-ink-muted',
                            )
                        "
                    >
                        <component
                            :is="rule.met ? CircleCheck : Circle"
                            class="size-3.5"
                            aria-hidden="true"
                        />
                        {{ rule.text }}
                        <span class="sr-only">{{ rule.met ? '(met)' : '(not met)' }}</span>
                    </li>
                </ul>
            </div>

            <PasswordField
                label="Confirm password"
                name="password_confirmation"
                required
                autocomplete="new-password"
                :maxlength="PASSWORD_MAX_LENGTH"
                :model-value="form.password_confirmation"
                :error="errors.password_confirmation"
                @update:model-value="setField('password_confirmation', $event)"
                @blur="touch('password_confirmation')"
            />

            <p class="text-aq-ink-muted flex items-center gap-1.5 text-xs">
                <ShieldCheck class="size-3.5 shrink-0" aria-hidden="true" />
                This link is single-use and expires {{ expiresInHours }} hours after it was sent.
            </p>

            <AppButton
                type="submit"
                class="w-full"
                :loading="form.processing"
                :disabled="form.processing || !longEnough || !matches"
            >
                Activate account
            </AppButton>
        </form>
    </AuthLayout>
</template>
