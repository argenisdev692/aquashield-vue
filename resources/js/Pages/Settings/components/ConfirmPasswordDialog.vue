<script setup lang="ts">
/**
 * The password gate Fortify requires before security changes. It posts through
 * the caller's JSON function, so the tab stays mounted and the parked action
 * resumes once the session records the confirmation.
 */
import { computed, shallowRef, watch } from 'vue';
import { ScanFace } from '@lucide/vue';
import AppButton from '@/Components/Forms/AppButton.vue';
import PasswordField from '@/Components/Forms/PasswordField.vue';
import { Button } from '@/Components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/Components/ui/dialog';
import { useZodForm } from '@/lib/forms';
import { userMessage } from '@/lib/http';
import { isWebAuthnSupported } from '@/lib/webauthn';
import { PasskeyError } from '@/Modules/Auth/composables/usePasskeys';
import { passwordGateSchema } from '@/Modules/Auth/schemas/password';

const { confirmPassword, confirmWithPasskey = undefined } = defineProps<{
    confirmPassword: (password: string) => Promise<void>;
    /** Offers the passkey path when the browser supports it. */
    confirmWithPasskey?: () => Promise<void>;
}>();

const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ confirmed: [] }>();

const { form, errors, submit, touch, setField } = useZodForm({
    initial: { password: '' },
    schema: passwordGateSchema,
});

const busy = shallowRef<'password' | 'passkey' | null>(null);
const failure = shallowRef<string | null>(null);
const canUsePasskey = computed(() => confirmWithPasskey !== undefined && isWebAuthnSupported());

// The credential never outlives the dialog.
watch(open, (visible) => {
    if (!visible) {
        form.reset('password');
        failure.value = null;
    }
});

const onOpenChange = (next: boolean): void => {
    if (busy.value === null) {
        open.value = next;
    }
};

const run = async (
    kind: 'password' | 'passkey',
    action: () => Promise<void>,
    fallback: string,
): Promise<void> => {
    if (busy.value !== null) {
        return;
    }

    busy.value = kind;
    failure.value = null;

    try {
        await action();
    } catch (caught) {
        // Only app errors carry copy a user can read; a dropped request does not.
        failure.value =
            caught instanceof PasskeyError ? caught.message : userMessage(caught, fallback);

        return;
    } finally {
        busy.value = null;
    }

    // Resume before closing: closing clears the parked action in the parent.
    emit('confirmed');
    open.value = false;
};

const onSubmit = (): void =>
    submit(() => {
        void run(
            'password',
            () => confirmPassword(form.password),
            'The password could not be confirmed. Try again.',
        );
    });

const onPasskey = (): void => {
    if (confirmWithPasskey) {
        void run(
            'passkey',
            confirmWithPasskey,
            'The passkey could not be confirmed. Use your password instead.',
        );
    }
};

const onInput = (value: string): void => {
    setField('password', value);
    failure.value = null;
};
</script>

<template>
    <Dialog :open="open" @update:open="onOpenChange">
        <DialogContent class="sm:max-w-md">
            <DialogHeader>
                <DialogTitle>Confirm it is you</DialogTitle>
                <DialogDescription>
                    Security changes need a fresh confirmation. This stays valid for a short time,
                    then you will be asked again.
                </DialogDescription>
            </DialogHeader>

            <form class="flex flex-col gap-4" novalidate @submit.prevent="onSubmit">
                <template v-if="canUsePasskey">
                    <Button
                        variant="outline"
                        class="h-11 w-full gap-2"
                        :disabled="busy !== null"
                        @click="onPasskey"
                    >
                        <ScanFace class="size-4" aria-hidden="true" />
                        {{
                            busy === 'passkey'
                                ? 'Waiting for your passkey…'
                                : 'Use a passkey instead'
                        }}
                    </Button>
                    <div class="flex items-center gap-3" aria-hidden="true">
                        <span class="bg-aq-shell-line h-px grow" />
                        <span class="text-surface-500 dark:text-surface-300 text-xs">or</span>
                        <span class="bg-aq-shell-line h-px grow" />
                    </div>
                </template>

                <PasswordField
                    label="Current password"
                    name="password"
                    required
                    autocomplete="current-password"
                    :autofocus="!canUsePasskey"
                    :model-value="form.password"
                    :error="errors.password ?? failure ?? undefined"
                    :disabled="busy !== null"
                    @update:model-value="onInput"
                    @blur="touch('password')"
                />

                <DialogFooter>
                    <Button
                        variant="outline"
                        class="h-11 min-w-28 rounded-md"
                        :disabled="busy !== null"
                        @click="onOpenChange(false)"
                    >
                        Cancel
                    </Button>
                    <AppButton
                        type="submit"
                        class="min-w-28"
                        :loading="busy === 'password'"
                        :disabled="busy === 'passkey'"
                    >
                        Confirm password
                    </AppButton>
                </DialogFooter>
            </form>
        </DialogContent>
    </Dialog>
</template>
