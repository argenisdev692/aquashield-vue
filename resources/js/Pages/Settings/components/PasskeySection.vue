<script setup lang="ts">
/**
 * Passkey enrolment and removal. The server owns the credential; this runs the
 * ceremonies and parks any action behind the password gate.
 */
import { computed, shallowRef } from 'vue';
import { CircleCheck, Plus, ScanFace, Trash2, TriangleAlert } from '@lucide/vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import AppButton from '@/Components/Forms/AppButton.vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import TextField from '@/Components/Forms/TextField.vue';
import { Button } from '@/Components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/Components/ui/dialog';
import { Tag } from '@/Components/ui/tag';
import { formatDateTime } from '@/lib/date';
import { useZodForm } from '@/lib/forms';
import { toPasskeyError } from '@/Modules/Auth/composables/usePasskeys';
import { passkeyNameSchema } from '@/Modules/Auth/schemas/passkey';
import ConfirmPasswordDialog from './ConfirmPasswordDialog.vue';
import SettingsCard from './SettingsCard.vue';
import { usePasswordGate, type PendingAction } from './usePasswordGate';

type Passkey = App.Data.Auth.PasskeyData;

const { passkeys, adding, removingId, add, remove } = defineProps<{
    passkeys: Passkey[];
    supported: boolean;
    adding: boolean;
    removingId: string | null;
    add: (name: string) => Promise<void>;
    remove: (uuid: string) => Promise<void>;
    confirmPassword: (password: string) => Promise<void>;
    confirmWithPasskey: () => Promise<void>;
}>();

const addOpen = shallowRef(false);
const target = shallowRef<Passkey | null>(null);
const failure = shallowRef<string | null>(null);
const notice = shallowRef<string | null>(null);

const { form, errors, submit, submitAttempts, touch, setField } = useZodForm({
    initial: { name: '' },
    schema: passkeyNameSchema,
});

const run = async (action: PendingAction): Promise<void> => {
    failure.value = null;
    notice.value = null;

    try {
        await action();
    } catch (caught) {
        const error = toPasskeyError(caught);

        // Dismissing the authenticator prompt is "not now", not a failure.
        if (error.code === 'cancelled') {
            return;
        }

        if (error.code === 'password-required') {
            // Two stacked dialogs would leave focus under the gate.
            addOpen.value = false;
            target.value = null;
            gate.require(action);

            return;
        }

        failure.value = error.message;
    }
};

const gate = usePasswordGate((action) => void run(action));
const { open: gateOpen } = gate;

const openAdd = (): void => {
    form.reset('name');
    failure.value = null;
    addOpen.value = true;
};

const onAddOpenChange = (next: boolean): void => {
    if (!adding) {
        addOpen.value = next;
        failure.value = null;
    }
};

const onSubmit = (): void =>
    submit(() => {
        // Captured now: a parked action may run after the form was reset.
        const name = form.name;

        void run(async () => {
            await add(name);
            addOpen.value = false;
            notice.value = 'Passkey added. You can now use it to sign in.';
        });
    });

const confirmRemove = (): void => {
    const current = target.value;

    if (current === null || removingId !== null) {
        return;
    }

    void run(async () => {
        await remove(current.uuid);
        target.value = null;
        notice.value = 'Passkey removed.';
    });
};

const openRemove = (passkey: Passkey): void => {
    failure.value = null;
    target.value = passkey;
};

const busy = computed(() => adding || removingId !== null);
const dialogOpen = computed(() => addOpen.value || target.value !== null);

const day = (value: string | null): string | null =>
    value === null ? null : formatDateTime(value, 'en-US', { dateStyle: 'medium' });

const detail = (passkey: Passkey): string =>
    [
        passkey.authenticator ?? 'Passkey',
        passkey.created_at === null ? null : `Added ${day(passkey.created_at)}`,
        passkey.last_used_at === null ? 'Never used' : `Last used ${day(passkey.last_used_at)}`,
    ]
        .filter(Boolean)
        .join(' · ');
</script>

<template>
    <div class="flex flex-col gap-4">
        <p
            v-if="notice !== null"
            role="status"
            class="border-aq-success/30 bg-aq-success/10 text-surface-800 dark:text-surface-100 flex items-start gap-2 rounded-lg border px-3 py-2 text-sm"
        >
            <CircleCheck class="text-aq-success mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {{ notice }}
        </p>
        <!-- With a dialog open the failure is shown inside it. -->
        <p
            v-if="failure !== null && !dialogOpen"
            role="alert"
            class="border-aq-danger/30 bg-aq-danger/10 text-aq-danger-strong flex items-start gap-2 rounded-lg border px-3 py-2 text-sm"
        >
            <TriangleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {{ failure }}
        </p>

        <SettingsCard
            title="Passkeys"
            description="A passkey signs you in with your fingerprint, face or device PIN. It cannot be phished."
        >
            <template #icon><ScanFace class="size-4" aria-hidden="true" /></template>
            <template #action>
                <Tag :variant="passkeys.length > 0 ? 'success' : 'outline'">
                    {{
                        passkeys.length === 0
                            ? 'None'
                            : `${passkeys.length} passkey${passkeys.length === 1 ? '' : 's'}`
                    }}
                </Tag>
            </template>

            <p v-if="!supported" class="text-surface-700 dark:text-surface-200 text-sm">
                This browser cannot create or use passkeys. Open AquaShield over HTTPS in a current
                browser, or keep signing in with your password.
            </p>
            <div v-else class="flex flex-col gap-4">
                <p
                    v-if="passkeys.length === 0"
                    class="text-surface-700 dark:text-surface-200 text-sm"
                >
                    No passkey yet. Add one to skip the password on this device and on any device
                    where you sign in with the same account.
                </p>
                <ul v-else class="flex flex-col gap-2">
                    <li
                        v-for="passkey in passkeys"
                        :key="passkey.uuid"
                        class="border-aq-shell-line flex flex-col gap-3 rounded-xl border p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                        <div class="min-w-0">
                            <p
                                class="text-surface-900 dark:text-surface-0 truncate text-sm font-medium"
                            >
                                {{ passkey.name }}
                            </p>
                            <p class="text-surface-500 dark:text-surface-300 mt-0.5 text-xs">
                                {{ detail(passkey) }}
                            </p>
                        </div>
                        <Button
                            variant="ghost"
                            size="sm"
                            :disabled="busy"
                            :aria-label="`Remove passkey ${passkey.name}`"
                            @click="openRemove(passkey)"
                        >
                            <Trash2 class="size-3.5" aria-hidden="true" />
                            Remove
                        </Button>
                    </li>
                </ul>
                <div>
                    <AppButton :loading="adding" @click="openAdd">
                        <Plus class="mr-2 size-4" aria-hidden="true" />
                        Add a passkey
                    </AppButton>
                </div>
            </div>
        </SettingsCard>

        <Dialog :open="addOpen" @update:open="onAddOpenChange">
            <DialogContent class="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Add a passkey</DialogTitle>
                    <DialogDescription>
                        Your browser asks for your fingerprint, face or device PIN. Only a public
                        key is stored on the server.
                    </DialogDescription>
                </DialogHeader>

                <form class="flex flex-col gap-4" novalidate @submit.prevent="onSubmit">
                    <FormErrorSummary
                        :errors="errors"
                        :labels="{ name: 'Passkey name' }"
                        :submit-attempts="submitAttempts"
                    />
                    <p v-if="failure !== null" role="alert" class="text-aq-danger-strong text-sm">
                        {{ failure }}
                    </p>
                    <TextField
                        label="Passkey name"
                        name="name"
                        required
                        autofocus
                        hint="Something you will recognise later, like “Work laptop”."
                        :model-value="form.name"
                        :error="errors.name"
                        @update:model-value="setField('name', $event)"
                        @blur="touch('name')"
                    />
                    <DialogFooter>
                        <Button
                            variant="outline"
                            :disabled="adding"
                            @click="onAddOpenChange(false)"
                        >
                            Cancel
                        </Button>
                        <AppButton type="submit" :loading="adding">Create passkey</AppButton>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>

        <CrudDialog
            :open="target !== null"
            :title="`Remove “${target?.name ?? ''}”?`"
            :description="`This passkey can no longer sign you in. Your password${passkeys.length > 1 ? ' and your other passkeys' : ''} still work, and two-factor settings are not affected.`"
            confirm-label="Remove passkey"
            cancel-label="Keep it"
            confirm-variant="destructive"
            :loading="removingId !== null"
            :error="failure"
            @update:open="(next) => !next && (target = null)"
            @confirm="confirmRemove"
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
