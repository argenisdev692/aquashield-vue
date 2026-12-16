<script setup lang="ts">
/**
 * Sign in: password first, passkey directly under it (also offered through
 * WebAuthn autofill on the email field), then a link to the e-mail code page. An
 * authenticator app is a second factor only, so it has no entry here.
 */
import { onBeforeUnmount, onMounted } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import { KeyRound, Mail } from '@lucide/vue';
import AuthLayout from '@/layouts/AuthLayout.vue';
import AppButton from '@/Components/Forms/AppButton.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import PasswordField from '@/Components/Forms/PasswordField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import { useFocusFirstInvalid, useZodForm } from '@/lib/forms';
import { useFormFailure } from '@/Modules/Auth/composables/useFormFailure';
import { usePasskeyLogin } from '@/Modules/Auth/composables/usePasskeyLogin';
import { loginSchema } from '@/Modules/Auth/schemas/login';
import GoogleButton from './components/GoogleButton.vue';
import MethodOption from './components/MethodOption.vue';

const {
    canResetPassword,
    status = null,
    demoCredentials = null,
} = defineProps<{
    canResetPassword: boolean;
    status?: string | null;
    demoCredentials?: { email: string; password: string; name: string } | null;
}>();

const {
    form: loginForm,
    errors: loginErrors,
    submit: submitLogin,
    submitAttempts: loginAttempts,
    touch: touchLogin,
    clearError: clearLoginError,
} = useZodForm({
    initial: {
        email: demoCredentials?.email ?? '',
        password: demoCredentials?.password ?? '',
    },
    schema: loginSchema,
});
useFocusFirstInvalid(loginAttempts, loginErrors);

const { failure, handlers } = useFormFailure();

const {
    authenticating: passkeyBusy,
    error: passkeyError,
    signIn: passkeySignIn,
    startAutofill,
    cancelAutofill,
} = usePasskeyLogin();

// A ceremony can resolve after the visitor left; only a mounted card redirects.
let mounted = true;
onBeforeUnmount(() => {
    mounted = false;
});

const follow = (result: { redirect: string } | null): void => {
    if (mounted && result !== null) {
        router.visit(result.redirect);
    }
};

/*
 * WebAuthn conditional UI. A password attempt or the passkey button ends it, so
 * both arm it again when they do not sign the visitor in.
 */
const armAutofill = (): void => {
    if (mounted) {
        void startAutofill().then(follow);
    }
};
onMounted(armAutofill);

const login = (): void =>
    submitLogin(() => {
        cancelAutofill();
        loginForm.post('/login', {
            ...handlers,
            preserveScroll: true,
            onFinish: () => {
                loginForm.reset('password');

                if (!loginForm.wasSuccessful) {
                    armAutofill();
                }
            },
        });
    });

const signInWithPasskey = async (): Promise<void> => {
    const result = await passkeySignIn();

    if (result === null) {
        armAutofill();

        return;
    }

    follow(result);
};

const fillDemo = (): void => {
    if (demoCredentials) {
        loginForm.email = demoCredentials.email;
        loginForm.password = demoCredentials.password;
        clearLoginError('email');
        clearLoginError('password');
    }
};

const linkClass =
    'rounded-sm text-sm font-medium text-aq-accent transition-colors hover:text-aq-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aq-accent motion-reduce:transition-none';
</script>

<template>
    <AuthLayout title="Sign in" subtitle="Access your account" width="md" align="start">
        <Head title="Sign in" />

        <p
            v-if="status"
            role="status"
            class="border-aq-accent/40 bg-aq-accent/10 text-aq-ink mb-4 rounded-md border px-3 py-2.5 text-sm font-medium"
        >
            {{ status }}
        </p>

        <div
            v-if="demoCredentials"
            class="border-aq-line bg-aq-elevated/60 mb-4 rounded-xl border p-4"
        >
            <div
                class="mb-2 flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
            >
                <span class="text-aq-ink-muted text-xs font-semibold tracking-wide uppercase">
                    Demo credentials
                </span>
                <button
                    type="button"
                    class="border-aq-line text-aq-accent hover:bg-aq-overlay/60 focus-visible:outline-aq-accent rounded-lg border px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                    @click="fillDemo"
                >
                    Fill demo credentials
                </button>
            </div>
            <dl class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                <dt class="text-aq-ink-muted">Email</dt>
                <dd class="text-aq-ink font-mono">{{ demoCredentials.email }}</dd>
                <dt class="text-aq-ink-muted">Password</dt>
                <dd class="text-aq-ink font-mono">{{ demoCredentials.password }}</dd>
                <dt class="text-aq-ink-muted">Name</dt>
                <dd class="text-aq-ink font-mono">{{ demoCredentials.name }}</dd>
            </dl>
        </div>

        <GoogleButton />

        <div class="my-5 flex items-center gap-3" aria-hidden="true">
            <span class="bg-aq-line h-px grow" />
            <span class="text-aq-ink-muted text-xs tracking-wide">or</span>
            <span class="bg-aq-line h-px grow" />
        </div>

        <form class="flex flex-col gap-4" novalidate @submit.prevent="login">
            <!-- Refused credentials are about the attempt, not about the email field. -->
            <FormAlert :message="failure ?? loginForm.errors.email" />
            <!-- Both tokens: `webauthn` alone would hide the field from password managers. -->
            <TextField
                v-model="loginForm.email"
                label="Email"
                name="email"
                type="email"
                autocomplete="username webauthn"
                required
                autofocus
                :error="loginForm.errors.email ? undefined : loginErrors.email"
                @update:model-value="clearLoginError('email')"
                @blur="touchLogin('email')"
            />
            <PasswordField
                v-model="loginForm.password"
                label="Password"
                name="password"
                required
                :error="loginErrors.password"
                @update:model-value="clearLoginError('password')"
                @blur="touchLogin('password')"
            />
            <div v-if="canResetPassword" class="flex justify-end">
                <Link href="/forgot-password" :class="linkClass"> Forgot password? </Link>
            </div>
            <AppButton type="submit" shine class="h-11 w-full" :loading="loginForm.processing">
                Sign in
            </AppButton>
        </form>

        <div class="border-aq-line my-5 border-t" aria-hidden="true" />

        <button
            type="button"
            :disabled="passkeyBusy"
            :aria-busy="passkeyBusy || undefined"
            class="border-aq-line bg-aq-elevated/40 text-aq-ink hover:border-aq-line-strong hover:bg-aq-overlay/60 focus-visible:outline-aq-accent flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border text-sm font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-wait disabled:opacity-70 motion-reduce:transition-none"
            @click="signInWithPasskey"
        >
            <KeyRound aria-hidden="true" class="size-4 shrink-0" />
            {{ passkeyBusy ? 'Waiting for your passkey…' : 'Sign in with a passkey' }}
        </button>
        <p v-if="passkeyError" role="alert" class="text-aq-danger-strong mt-2 text-sm font-medium">
            {{ passkeyError }}
        </p>

        <div class="mt-2">
            <MethodOption :icon="Mail" label="Email me a sign-in code" href="/login/otp?reset=1" />
        </div>
    </AuthLayout>
</template>
