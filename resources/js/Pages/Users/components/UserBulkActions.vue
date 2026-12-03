<script setup lang="ts">
/**
 * Contextual controls for the selected accounts. This only picks the action and
 * confirms it; the page runs it, because this bar unmounts when the reload
 * clears the selection. The server re-checks eligibility and returns the skips.
 */
import { computed, shallowRef } from 'vue';
import { KeyRound, RotateCcw, ShieldCheck, ShieldOff, Trash2, UserCog } from '@lucide/vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import { Button } from '@/Components/ui/button';

type Row = Pick<
    Modules.Users.Data.ManagedUserData,
    'uuid' | 'name' | 'status' | 'deleted_at' | 'is_super_admin'
>;

const {
    rows,
    roles,
    currentUserUuid,
    activeSuperAdminCount,
    processing = false,
} = defineProps<{
    rows: readonly Row[];
    roles: readonly string[];
    currentUserUuid: string;
    activeSuperAdminCount: number;
    processing?: boolean;
    canAssignRoles: boolean;
    canDelete: boolean;
    canRestore: boolean;
    canManageStatus: boolean;
}>();

const emit = defineEmits<{
    changeStatus: [rows: readonly Row[], status: 'active' | 'suspended'];
    assignRole: [rows: readonly Row[], role: string];
    invite: [rows: readonly Row[]];
    remove: [rows: readonly Row[]];
    restore: [rows: readonly Row[]];
}>();

const confirmSuspend = shallowRef(false);
const confirmDelete = shallowRef(false);
const roleDialog = shallowRef(false);
const selectedRole = shallowRef<string | number | null>(null);

const invited = computed(() => rows.filter((row) => row.status === 'invited'));
const trashed = computed(() => rows.filter((row) => row.deleted_at !== null));
const includesProtected = computed(() =>
    rows.some(
        (row) =>
            row.uuid === currentUserUuid ||
            (row.is_super_admin && row.status === 'active' && activeSuperAdminCount === 1),
    ),
);
const protectedHint = computed(() =>
    includesProtected.value
        ? 'Deselect your own account or the last active super administrator.'
        : undefined,
);
const accounts = computed(() => `${rows.length} ${rows.length === 1 ? 'account' : 'accounts'}`);
const names = computed(() => rows.map((row) => row.name).join(', '));

const suspend = (): void => {
    confirmSuspend.value = false;
    emit('changeStatus', rows, 'suspended');
};
const remove = (): void => {
    confirmDelete.value = false;
    emit('remove', rows);
};
const openRoleDialog = (): void => {
    selectedRole.value = null;
    roleDialog.value = true;
};
const assign = (): void => {
    if (selectedRole.value !== null) {
        roleDialog.value = false;
        emit('assignRole', rows, String(selectedRole.value));
    }
};
</script>

<template>
    <div class="flex flex-wrap items-center gap-2">
        <template v-if="canManageStatus">
            <Button
                size="sm"
                variant="outline"
                class="h-8"
                :disabled="processing"
                @click="emit('changeStatus', rows, 'active')"
            >
                <ShieldCheck class="size-3.5" aria-hidden="true" />
                Activate
            </Button>
            <Button
                size="sm"
                variant="warning"
                class="h-8"
                :disabled="processing || includesProtected"
                :title="protectedHint"
                @click="confirmSuspend = true"
            >
                <ShieldOff class="size-3.5" aria-hidden="true" />
                Suspend
            </Button>
        </template>
        <Button
            v-if="canAssignRoles"
            size="sm"
            variant="outline"
            class="h-8"
            :disabled="processing || includesProtected"
            :title="protectedHint"
            @click="openRoleDialog"
        >
            <UserCog class="size-3.5" aria-hidden="true" />
            Assign role
        </Button>
        <Button
            v-if="canManageStatus"
            size="sm"
            variant="outline"
            class="h-8"
            :disabled="processing || invited.length === 0"
            :title="invited.length === 0 ? 'Select at least one invited account.' : undefined"
            @click="emit('invite', invited)"
        >
            <KeyRound class="size-3.5" aria-hidden="true" />
            Resend invites
        </Button>
        <Button
            v-if="canRestore && trashed.length > 0"
            size="sm"
            variant="outline"
            class="h-8"
            :disabled="processing"
            @click="emit('restore', trashed)"
        >
            <RotateCcw class="size-3.5" aria-hidden="true" />
            Restore
        </Button>
        <Button
            v-if="canDelete"
            size="sm"
            variant="destructive"
            class="h-8"
            :disabled="processing || includesProtected"
            :title="protectedHint"
            @click="confirmDelete = true"
        >
            <Trash2 class="size-3.5" aria-hidden="true" />
            Delete
        </Button>

        <p
            v-if="includesProtected"
            class="text-surface-600 dark:text-surface-300 basis-full text-xs font-medium"
        >
            Your own account and the last active super administrator cannot be suspended or deleted.
            Deselect them to continue.
        </p>

        <CrudDialog
            v-model:open="confirmSuspend"
            :title="`Suspend ${accounts}?`"
            description="Sessions and API tokens are revoked immediately. The accounts can be reactivated later."
            confirm-label="Suspend"
            confirm-variant="destructive"
            @confirm="suspend"
        >
            <p class="text-surface-600 dark:text-surface-300 text-sm">{{ names }}</p>
        </CrudDialog>

        <CrudDialog
            v-model:open="confirmDelete"
            :title="`Delete ${accounts}?`"
            description="The accounts are soft-deleted and can be restored later. Access is removed immediately."
            confirm-label="Delete"
            confirm-variant="destructive"
            @confirm="remove"
        >
            <p class="text-surface-600 dark:text-surface-300 text-sm">{{ names }}</p>
        </CrudDialog>

        <CrudDialog
            v-model:open="roleDialog"
            title="Assign a role"
            :description="`The selected ${accounts} will have their role set replaced.`"
            confirm-label="Assign role"
            :confirm-disabled="selectedRole === null"
            @confirm="assign"
        >
            <SelectField
                v-model="selectedRole"
                label="Role"
                name="bulk_role"
                placeholder="Choose a role"
                required
                :options="roles.map((role) => ({ value: role, label: role }))"
            />
        </CrudDialog>
    </div>
</template>
