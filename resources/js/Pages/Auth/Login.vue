<script setup lang="ts">
/**
 * Sign in: password first, passkey directly under it (also offered through
 * WebAuthn autofill on the email field), and the two one-time-code transports
 * behind a "Sign-in options" disclosure.
 */
import { computed, onBeforeUnmount, onWatcherCleanup, shallowRef, useId, watch } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import { ChevronDown, KeyRound, Mail, ShieldCheck } from '@lucide/vue';
import AuthLayout from '@/layouts/AuthLayout.vue';
import AppButton from '@/Components/Forms/AppButton.vue';
import CheckboxField from '@/Components/Forms/CheckboxField.vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import OtpField from '@/Components/Forms/OtpField.vue';
import PasswordField from '@/Components/Forms/PasswordField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import { useZodForm } from '@/lib/forms';
import { cn } from '@/lib/utils';
import { useEmailCodeLogin } from '@/Modules/Auth/composables/useEmailCodeLogin';
import { usePasskeyLogin } from '@/Modules/Auth/composables/usePasskeyLogin';
import {
    authenticatorSchema,
    emailCodeSchema,
    loginSchema,
    signInCodeSchema,
} from '@/Modules/Auth/schemas/login';
import BackToSignIn from './components/BackToSignIn.vue';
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

type AuthStep = 'password' | 'email-code' | 'authenticator';

const step = shallowRef<AuthStep>('password');
const optionsOpen = shallowRef(false);
const optionsId = `sign-in-options-${useId()}`;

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
        remember: false as boolean,
    },
    schema: loginSchema,
});

const {
    step: emailCodeStep,
    email: emailCodeEmail,
    error: emailCodeError,
    sending: emailCodeSending,
    verifying: emailCodeVerifying,
    send: sendEmailCode,
    verify: verifyEmailCode,
    reset: resetEmailCode,
} = useEmailCodeLogin();

const {
    form: emailCodeForm,
    errors: emailCodeErrors,
    submit: submitEmailCode,
    submitAttempts: emailCodeAttempts,
    touch: touchEmailCode,
    clearError: clearEmailCodeError,
} = useZodForm({ initial: { email: demoCredentials?.email ?? '' }, schema: emailCodeSchema });

const {
    form: codeForm,
    errors: codeErrors,
    submit: submitCode,
    submitAttempts: codeAttempts,
    touch: touchCode,
    clearError: clearCodeError,
} = useZodForm({ initial: { code: '' }, schema: signInCodeSchema });

const {
    form: authenticatorForm,
    errors: authenticatorErrors,
    submit: submitAuthenticator,
    submitAttempts: authenticatorAttempts,
    touch: touchAuthenticator,
    clearError: clearAuthenticatorError,
} = useZodForm({
    initial: { email: demoCredentials?.email ?? '', code: '' },
    schema: authenticatorSchema,
});

// One address for every transport, so it is never typed twice.
const email = computed({
    get: () => loginForm.email,
    set: (value: string) => {
        loginForm.email = value;
        emailCodeForm.email = value;
        authenticatorForm.email = value;
        clearLoginError('email');
        clearEmailCodeError('email');
        clearAuthenticatorError('email');
    },
});

const {
    authenticating: passkeyBusy,
    error: passkeyError,
    clearError: clearPasskeyError,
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

// WebAuthn conditional UI runs on the password step only.
watch(
    step,
    (current) => {
        if (current !== 'password') {
            return;
        }

        let active = true;
        void startAutofill().then((result) => {
            if (active) {
                follow(result);
            }
        });
        onWatcherCleanup(() => {
            active = false;
            cancelAutofill();
        });
    },
    { immediate: true },
);

const login = (): void => {
    cancelAutofill();
    submitLogin(() =>
        loginForm.post('/login', {
            preserveScroll: true,
            onFinish: () => loginForm.reset('password'),
        }),
    );
};

const fillDemo = (): void => {
    if (demoCredentials) {
        email.value = demoCredentials.email;
        loginForm.password = demoCredentials.password;
    }
};

const sendCode = (): void => submitEmailCode(() => void sendEmailCode(emailCodeForm.email));

const verifyCode = (): void => submitCode(() => void verifyEmailCode(codeForm.code).then(follow));

const signInWithAuthenticator = (): void =>
    submitAuthenticator(() =>
        authenticatorForm.post('/login/authenticator', {
            onSuccess: () => authenticatorForm.reset('code'),
        }),
    );

const startOver = (): void => {
    resetEmailCode();
    codeForm.reset('code');
};

const goTo = (next: AuthStep): void => {
    startOver();
    clearPasskeyError();
    optionsOpen.value = false;
    step.value = next;
};

const heading = computed(() => {
    if (step.value === 'authenticator') {
        return {
            title: 'Use your authenticator app',
            subtitle: 'Enter the six-digit code it shows for AquaShield',
        };
    }

    if (step.value === 'email-code') {
        return emailCodeStep.value === 'email'
            ? {
                  title: 'Sign in with an email code',
                  subtitle: 'We will send a six-digit code to your inbox',
              }
            : {
                  title: 'Check your email',
                  subtitle: `Enter the code sent to ${emailCodeEmail.value || email.value}`,
              };
    }

    return { title: 'Sign in', subtitle: 'Access your account' };
});

const fieldLabels = {
    email: 'Email',
    password: 'Password',
    remember: 'Remember me',
    code: 'Sign-in code',
};

const linkClass =
    'rounded-sm text-sm font-medium text-aq-accent transition-colors hover:text-aq-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-aq-accent motion-reduce:transition-none';
</script>

<template>
    <AuthLayout :title="heading.title" :subtitle="heading.subtitle" width="md" align="start">
        <Head title="Sign in" />

        <p
            v-if="status"
            role="status"
            class="border-aq-accent/40 bg-aq-accent/10 text-aq-ink mb-4 rounded-md border px-3 py-2.5 text-sm font-medium"
        >
            {{ status }}
        </p>

        <template v-if="step === 'password'">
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
                <FormErrorSummary
                    :errors="loginErrors"
                    :labels="fieldLabels"
                    :submit-attempts="loginAttempts"
                />
                <!-- Both tokens: `webauthn` alone would hide the field from password managers. -->
                <TextField
                    v-model="email"
                    label="Email"
                    name="email"
                    type="email"
                    autocomplete="username webauthn"
                    required
                    autofocus
                    :error="loginErrors.email"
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
                <div class="flex items-center justify-between gap-4">
                    <CheckboxField
                        v-model="loginForm.remember"
                        label="Remember me"
                        name="remember"
                        :error="loginErrors.remember"
                    />
                    <Link v-if="canResetPassword" href="/forgot-password" :class="linkClass">
                        Forgot password?
                    </Link>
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
                @click="passkeySignIn().then(follow)"
            >
                <KeyRound aria-hidden="true" class="size-4 shrink-0" />
                {{ passkeyBusy ? 'Waiting for your passkey…' : 'Sign in with a passkey' }}
            </button>
            <p
                v-if="passkeyError"
                role="alert"
                class="text-aq-danger-strong mt-2 text-sm font-medium"
            >
                {{ passkeyError }}
            </p>

            <div class="mt-2">
                <button
                    type="button"
                    :aria-expanded="optionsOpen"
                    :aria-controls="optionsId"
                    class="text-aq-ink-muted hover:text-aq-ink focus-visible:outline-aq-accent flex h-11 w-full items-center justify-between gap-2 rounded-md px-1 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                    @click="optionsOpen = !optionsOpen"
                >
                    <span>Sign-in options</span>
                    <ChevronDown
                        aria-hidden="true"
                        :class="
                            cn(
                                'size-4 shrink-0 transition-transform motion-reduce:transform-none',
                                optionsOpen && 'rotate-180',
                            )
                        "
                    />
                </button>
                <div v-show="optionsOpen" :id="optionsId" class="mt-1 flex flex-col gap-1">
                    <MethodOption
                        :icon="Mail"
                        label="Email me a sign-in code"
                        @choose="goTo('email-code')"
                    />
                    <MethodOption
                        :icon="ShieldCheck"
                        label="Use an authenticator app"
                        @choose="goTo('authenticator')"
                    />
                </div>
            </div>
        </template>

        <template v-else-if="step === 'email-code' && emailCodeStep === 'email'">
            <BackToSignIn @back="goTo('password')" />
            <form class="flex flex-col gap-4" novalidate @submit.prevent="sendCode">
                <FormErrorSummary
                    :errors="emailCodeErrors"
                    :labels="fieldLabels"
                    :submit-attempts="emailCodeAttempts"
                />
                <p
                    v-if="emailCodeError"
                    role="alert"
                    class="text-aq-danger-strong text-sm font-medium"
                >
                    {{ emailCodeError }}
                </p>
                <TextField
                    v-model="email"
                    label="Email"
                    name="email"
                    type="email"
                    autocomplete="username"
                    required
                    autofocus
                    :error="emailCodeErrors.email"
                    @blur="touchEmailCode('email')"
                />
                <AppButton type="submit" class="w-full" :loading="emailCodeSending">
                    Send sign-in code
                </AppButton>
                <p class="text-aq-ink-muted text-xs leading-relaxed">
                    The code expires in two minutes. If the address is registered, it arrives in a
                    few seconds.
                </p>
            </form>
        </template>

        <template v-else-if="step === 'email-code'">
            <BackToSignIn @back="goTo('password')" />
            <form class="flex flex-col gap-4" novalidate @submit.prevent="verifyCode">
                <p
                    v-if="emailCodeError"
                    role="alert"
                    class="text-aq-danger-strong text-sm font-medium"
                >
                    {{ emailCodeError }}
                </p>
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
                <AppButton type="submit" class="w-full" :loading="emailCodeVerifying">
                    Verify and sign in
                </AppButton>
                <button type="button" :class="linkClass" @click="startOver">
                    Use a different email
                </button>
            </form>
        </template>

        <template v-else>
            <BackToSignIn @back="goTo('password')" />
            <form class="flex flex-col gap-4" novalidate @submit.prevent="signInWithAuthenticator">
                <FormErrorSummary
                    :errors="authenticatorErrors"
                    :labels="fieldLabels"
                    :submit-attempts="authenticatorAttempts"
                />
                <TextField
                    v-model="email"
                    label="Email"
                    name="email"
                    type="email"
                    autocomplete="username"
                    required
                    autofocus
                    :error="authenticatorErrors.email"
                    @blur="touchAuthenticator('email')"
                />
                <OtpField
                    v-model="authenticatorForm.code"
                    label="Authenticator code"
                    name="code"
                    required
                    :error="authenticatorErrors.code"
                    @update:model-value="clearAuthenticatorError('code')"
                    @blur="touchAuthenticator('code')"
                />
                <AppButton type="submit" class="w-full" :loading="authenticatorForm.processing">
                    Sign in with authenticator
                </AppButton>
                <p class="text-aq-ink-muted text-xs leading-relaxed">
                    No authenticator yet? Sign in with your password, then scan the QR in Profile
                    &amp; security.
                </p>
            </form>
        </template>
    </AuthLayout>
</template>
