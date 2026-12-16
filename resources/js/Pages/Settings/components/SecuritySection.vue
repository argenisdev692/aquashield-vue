<script setup lang="ts">
/**
 * Fortify two-factor management. Destructive paths are confirmed, and an action
 * that hits the password gate is parked and resumed after it.
 */
import { computed, shallowRef } from 'vue';
import { useTimeoutFn } from '@vueuse/core';
import {
    CircleCheck,
    Copy,
    Download,
    KeyRound,
    RefreshCw,
    ScanFace,
    ShieldCheck,
    ShieldOff,
    Smartphone,
    TriangleAlert,
} from '@lucide/vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import AppButton from '@/Components/Forms/AppButton.vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import OtpField from '@/Components/Forms/OtpField.vue';
import { Button } from '@/Components/ui/button';
import { Skeleton } from '@/Components/ui/skeleton';
import { Tag, type TagVariant } from '@/Components/ui/tag';
import { saveDownloadedFile } from '@/lib/download';
import { useZodForm } from '@/lib/forms';
import {
    toTwoFactorError,
    useTwoFactorSettings,
} from '@/Modules/Auth/composables/useTwoFactorSettings';
import { twoFactorSetupCodeSchema } from '@/Modules/Auth/schemas/twoFactor';
import ConfirmPasswordDialog from './ConfirmPasswordDialog.vue';
import SettingsCard from './SettingsCard.vue';
import { usePasswordGate, type PendingAction } from './usePasswordGate';

const { enabled, confirmed } = defineProps<{
    enabled: boolean;
    confirmed: boolean;
    passkeysCount: number;
    /** Present when the account has a passkey that can confirm the gate. */
    confirmWithPasskey?: () => Promise<void>;
}>();

const {
    qrDataUrl,
    qrLoading,
    qrError,
    recoveryCodes,
    recoveryLoading,
    recoveryError,
    actionPending,
    setupKey,
    setupKeyLoading,
    loadSetupKey,
    enable,
    disable,
    confirm,
    regenerateRecoveryCodes,
    confirmPassword,
    loadRecoveryCodes,
    refreshQr,
} = useTwoFactorSettings({ enabled: () => enabled, confirmed: () => confirmed });

const failure = shallowRef<string | null>(null);
const notice = shallowRef<string | null>(null);
const disableOpen = shallowRef(false);
const regenerateOpen = shallowRef(false);

const { form, errors, submit, submitAttempts, touch, setField } = useZodForm({
    initial: { code: '' },
    schema: twoFactorSetupCodeSchema,
});

const run = async (action: PendingAction): Promise<void> => {
    failure.value = null;
    notice.value = null;

    try {
        await action();
    } catch (caught) {
        const error = toTwoFactorError(caught);

        if (error.code === 'password-required') {
            gate.require(action);

            return;
        }

        failure.value = error.message;
    }
};

const gate = usePasswordGate((action) => void run(action));
const { open: gateOpen } = gate;

const onEnable = (): void =>
    void run(async () => {
        await enable();
        notice.value = 'Two-factor enabled. Scan the QR code, then confirm the code.';
    });

const onConfirmCode = (): void =>
    submit(() => {
        void run(async () => {
            try {
                await confirm(form.code);
                form.reset('code');
                notice.value = 'Two-factor authentication confirmed.';
            } catch (caught) {
                const error = toTwoFactorError(caught);

                if (error.fieldErrors.code === undefined) {
                    throw error;
                }

                // The field owns this message; a second box would repeat it.
                form.setError('code', error.fieldErrors.code);
            }
        });
    });

const onDisable = (): void => {
    disableOpen.value = false;
    void run(async () => {
        await disable();
        notice.value = 'Two-factor authentication disabled.';
    });
};

const onRegenerate = (): void => {
    regenerateOpen.value = false;
    void run(async () => {
        await regenerateRecoveryCodes();
        notice.value = 'New recovery codes generated. Store them safely.';
    });
};

const onViewCodes = (): void => void run(loadRecoveryCodes);

const onRetryQr = (): void => {
    if (qrError.value?.code === 'password-required') {
        gate.require(refreshQr);
    } else {
        void run(refreshQr);
    }
};

const onShowSetupKey = (): void => void run(loadSetupKey);

const copied = shallowRef<'codes' | 'key' | null>(null);
const { start: resetCopied } = useTimeoutFn(
    () => {
        copied.value = null;
    },
    2000,
    { immediate: false },
);

const copy = async (what: 'codes' | 'key', text: string, refusal: string): Promise<void> => {
    try {
        await navigator.clipboard.writeText(text);
        copied.value = what;
        resetCopied();
    } catch {
        failure.value = refusal;
    }
};

const copyCodes = (): Promise<void> =>
    copy(
        'codes',
        (recoveryCodes.value ?? []).join('\n'),
        'The recovery codes could not be copied. Select them and copy manually.',
    );

const copySetupKey = (): Promise<void> =>
    copy(
        'key',
        setupKey.value ?? '',
        'The setup key could not be copied. Select it and copy manually.',
    );

const downloadCodes = (): void => {
    const text = `${(recoveryCodes.value ?? []).join('\n')}\n`;

    saveDownloadedFile(
        new Blob([text], { type: 'text/plain;charset=utf-8' }),
        null,
        'aquashield-recovery-codes.txt',
    );
};

const visibleRecoveryError = computed(() =>
    recoveryError.value && recoveryError.value.code !== 'password-required'
        ? recoveryError.value.message
        : null,
);

const status = computed<{ variant: TagVariant; short: string; long: string }>(() => {
    if (!enabled) {
        return { variant: 'outline', short: 'Off', long: 'TOTP off' };
    }

    return confirmed
        ? { variant: 'success', short: 'On', long: 'TOTP on' }
        : { variant: 'warning', short: 'Setup incomplete', long: 'TOTP setup incomplete' };
});
</script>

<template>
    <div class="flex flex-col gap-6">
        <p
            v-if="notice !== null"
            role="status"
            class="border-aq-success/30 bg-aq-success/10 text-surface-800 dark:text-surface-100 flex items-start gap-2 rounded-lg border px-3 py-2 text-sm"
        >
            <CircleCheck class="text-aq-success mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {{ notice }}
        </p>
        <p
            v-if="failure !== null"
            role="alert"
            class="border-aq-danger/30 bg-aq-danger/10 text-aq-danger-strong flex items-start gap-2 rounded-lg border px-3 py-2 text-sm"
        >
            <TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {{ failure }}
        </p>

        <!-- A passkey sign-in is already multi-factor, so both are shown. -->
        <div class="flex flex-wrap items-center gap-2">
            <span class="text-surface-700 dark:text-surface-200 text-sm font-medium">
                Sign-in security
            </span>
            <Tag :variant="passkeysCount > 0 ? 'success' : 'outline'">
                <ScanFace class="mr-1 size-3" aria-hidden="true" />
                {{ passkeysCount > 0 ? `Passkey ×${passkeysCount}` : 'No passkey' }}
            </Tag>
            <Tag :variant="status.variant">
                <Smartphone class="mr-1 size-3" aria-hidden="true" />
                {{ status.long }}
            </Tag>
        </div>

        <SettingsCard
            title="Two-factor authentication"
            description="A one-time code from an authenticator app is required after your password."
        >
            <template #icon><Smartphone class="size-4" aria-hidden="true" /></template>
            <template #action>
                <Tag :variant="status.variant">{{ status.short }}</Tag>
            </template>

            <div v-if="!enabled" class="flex flex-col gap-5">
                <p class="text-surface-700 dark:text-surface-200 text-sm">
                    Two-factor authentication adds a second lock to your account. Even if someone
                    learns your password, they still need the rotating code from your phone.
                </p>
                <ul
                    class="text-surface-600 dark:text-surface-300 grid gap-2 text-sm sm:grid-cols-2"
                >
                    <li class="flex items-start gap-2">
                        <ShieldCheck
                            class="text-aq-success mt-0.5 size-4 shrink-0"
                            aria-hidden="true"
                        />
                        Works with 1Password, Authy, Google Authenticator and similar apps.
                    </li>
                    <li class="flex items-start gap-2">
                        <KeyRound
                            class="text-aq-accent mt-0.5 size-4 shrink-0"
                            aria-hidden="true"
                        />
                        Recovery codes keep you in if the phone is lost.
                    </li>
                </ul>
                <div>
                    <AppButton shine :loading="actionPending" @click="onEnable">
                        <ShieldCheck class="mr-2 size-4" aria-hidden="true" />
                        Enable two-factor authentication
                    </AppButton>
                </div>
            </div>

            <div v-else-if="!confirmed" class="grid gap-6 lg:grid-cols-[13rem_minmax(0,1fr)]">
                <div
                    class="border-aq-shell-line bg-surface-50 dark:bg-surface-950/40 flex flex-col items-center gap-3 rounded-xl border p-4"
                >
                    <Skeleton v-if="qrLoading" class="size-44 rounded-lg" />
                    <img
                        v-else-if="qrDataUrl"
                        :src="qrDataUrl"
                        alt="QR code for your authenticator app"
                        class="bg-surface-0 size-44 rounded-lg p-2"
                    />
                    <div
                        v-else
                        class="border-surface-300 dark:border-surface-700 flex size-44 flex-col items-center justify-center gap-2 rounded-lg border border-dashed p-3 text-center"
                    >
                        <ShieldOff class="text-surface-500 size-5" aria-hidden="true" />
                        <p class="text-surface-600 dark:text-surface-300 text-xs">
                            {{ qrError?.message ?? 'The QR code could not be loaded.' }}
                        </p>
                        <Button variant="outline" size="sm" @click="onRetryQr">
                            {{
                                qrError?.code === 'password-required' ? 'Confirm password' : 'Retry'
                            }}
                        </Button>
                    </div>
                    <p class="text-surface-600 dark:text-surface-300 text-center text-xs">
                        Scan with your authenticator app.
                    </p>
                    <Button
                        v-if="setupKey === null"
                        variant="ghost"
                        size="sm"
                        :disabled="setupKeyLoading"
                        @click="onShowSetupKey"
                    >
                        {{ setupKeyLoading ? 'Loading key…' : 'Can’t scan? Show setup key' }}
                    </Button>
                    <div v-else class="flex w-full flex-col items-center gap-2">
                        <p class="text-surface-600 dark:text-surface-300 text-center text-xs">
                            Or type this key into the app:
                        </p>
                        <code
                            class="border-aq-shell-line bg-surface-0 text-surface-800 dark:bg-surface-950/50 dark:text-surface-100 block w-full rounded-lg border px-2 py-1.5 text-center font-mono text-xs break-all select-all"
                        >
                            {{ setupKey }}
                        </code>
                        <Button variant="outline" size="sm" @click="copySetupKey">
                            <Copy class="size-4" aria-hidden="true" />
                            {{ copied === 'key' ? 'Copied' : 'Copy key' }}
                        </Button>
                    </div>
                </div>

                <form class="flex flex-col gap-4" novalidate @submit.prevent="onConfirmCode">
                    <FormErrorSummary
                        :errors="errors"
                        :labels="{ code: 'Authentication code' }"
                        :submit-attempts="submitAttempts"
                    />
                    <OtpField
                        label="Authentication code"
                        name="code"
                        required
                        hint="Enter the six-digit code currently shown in the app."
                        :model-value="form.code"
                        :error="errors.code"
                        @update:model-value="setField('code', $event)"
                        @blur="touch('code')"
                    />
                    <div class="flex flex-wrap gap-2">
                        <AppButton type="submit" :loading="actionPending" :disabled="actionPending">
                            Verify and turn on
                        </AppButton>
                        <Button
                            variant="destructive"
                            :disabled="actionPending"
                            @click="disableOpen = true"
                        >
                            Cancel setup
                        </Button>
                    </div>
                </form>
            </div>

            <div v-else class="flex flex-col gap-5">
                <p class="text-surface-700 dark:text-surface-200 text-sm">
                    Two-factor authentication is active. Keep the recovery codes somewhere safe:
                    they are the only way back in if you lose the authenticator.
                </p>
                <div>
                    <Button variant="outline" :disabled="actionPending" @click="disableOpen = true">
                        <ShieldOff class="size-4" aria-hidden="true" />
                        Disable two-factor
                    </Button>
                </div>
            </div>
        </SettingsCard>

        <SettingsCard
            v-if="enabled && confirmed"
            title="Recovery codes"
            description="Each code works once. Store them offline, not in the same place as your password."
        >
            <template #icon><KeyRound class="size-4" aria-hidden="true" /></template>
            <template v-if="recoveryCodes" #action>
                <Tag variant="outline">{{ recoveryCodes.length }} codes</Tag>
            </template>

            <div class="flex flex-col gap-4">
                <p v-if="visibleRecoveryError" role="alert" class="text-aq-danger-strong text-sm">
                    {{ visibleRecoveryError }}
                </p>
                <p v-if="!recoveryCodes" class="text-surface-700 dark:text-surface-200 text-sm">
                    Recovery codes are hidden until you ask for them. Viewing them requires a fresh
                    password confirmation.
                </p>
                <ul v-else class="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <li v-for="code in recoveryCodes" :key="code">
                        <code
                            class="border-aq-shell-line bg-surface-50 text-surface-800 dark:bg-surface-950/50 dark:text-surface-100 block rounded-lg border px-2 py-1.5 text-center font-mono text-xs"
                        >
                            {{ code }}
                        </code>
                    </li>
                </ul>

                <div class="flex flex-wrap gap-2">
                    <Button
                        v-if="!recoveryCodes"
                        variant="outline"
                        :disabled="recoveryLoading"
                        @click="onViewCodes"
                    >
                        <KeyRound class="size-4" aria-hidden="true" />
                        {{ recoveryLoading ? 'Loading codes…' : 'View recovery codes' }}
                    </Button>
                    <template v-else>
                        <Button variant="outline" @click="copyCodes">
                            <Copy class="size-4" aria-hidden="true" />
                            {{ copied === 'codes' ? 'Copied' : 'Copy all' }}
                        </Button>
                        <Button variant="outline" @click="downloadCodes">
                            <Download class="size-4" aria-hidden="true" />
                            Download .txt
                        </Button>
                    </template>
                    <Button
                        variant="ghost"
                        :disabled="actionPending"
                        @click="regenerateOpen = true"
                    >
                        <RefreshCw class="size-4" aria-hidden="true" />
                        Regenerate
                    </Button>
                </div>
            </div>
        </SettingsCard>

        <CrudDialog
            v-model:open="disableOpen"
            title="Turn off two-factor authentication?"
            description="Your account will rely on the password alone. Recovery codes stop working immediately."
            confirm-label="Turn off"
            cancel-label="Keep it on"
            confirm-variant="destructive"
            @confirm="onDisable"
        />
        <CrudDialog
            v-model:open="regenerateOpen"
            title="Regenerate recovery codes?"
            description="Every existing recovery code stops working. Any device that is signed in stays signed in."
            confirm-label="Regenerate codes"
            @confirm="onRegenerate"
        />
        <ConfirmPasswordDialog
            :open="gateOpen"
            :confirm-password="confirmPassword"
            :confirm-with-passkey="confirmWithPasskey"
            @update:open="gate.setOpen"
            @confirmed="gate.confirmed"
        />
    </div>
</template>
