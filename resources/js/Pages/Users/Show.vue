<script setup lang="ts">
/**
 * The staff member's control panel. Profile and access are separate forms; the
 * lifecycle actions are confirmed here and re-checked by the server.
 */
import { computed, shallowRef } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import {
    Calendar,
    CircleX,
    KeyRound,
    Mail,
    Pencil,
    RotateCcw,
    Shield,
    ShieldOff,
    Trash2,
    UserRound,
    X,
} from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { Tag } from '@/Components/ui/tag';
import { formatDateTime } from '@/lib/date';
import UserAccessPanel from './components/UserAccessPanel.vue';
import UserStatusBadge from './components/UserStatusBadge.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const {
    user,
    activeSuperAdminCount,
    canResendInvitation,
    canSendPasswordReset,
    invitationExpiresInHours,
    passwordResetExpiresInMinutes,
} = defineProps<{
    user: Modules.Users.Data.ManagedUserData;
    catalog: Modules.Users.Data.UserAccessCatalogData;
    activeSuperAdminCount: number;
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
    canSuspend: boolean;
    canActivate: boolean;
    canResendInvitation: boolean;
    canSendPasswordReset: boolean;
    canAssignRoles: boolean;
    canAssignPermissions: boolean;
    invitationExpiresInHours: number;
    passwordResetExpiresInMinutes: number;
}>();

const deleted = computed(() => user.deleted_at !== null);
// The same server flag the policy uses, not a role name inferred here.
const lastActiveAdmin = computed(
    () => user.is_super_admin && user.status === 'active' && activeSuperAdminCount === 1,
);

type Confirmation = 'delete' | 'suspend' | 'link';

const busy = shallowRef(false);
const actionError = shallowRef<string | null>(null);
const confirming = shallowRef<Confirmation | null>(null);

const dialog = computed(() => {
    if (confirming.value === 'delete') {
        return {
            title: `Delete ${user.name}?`,
            description:
                'The account is soft-deleted and can be restored from the list. Its access is removed immediately.',
            label: 'Delete',
            destructive: true,
        };
    }

    if (confirming.value === 'suspend') {
        return {
            title: `Suspend ${user.name}?`,
            description:
                'The account is signed out, its API tokens are revoked, and it cannot sign in until reactivated.',
            label: 'Suspend',
            destructive: true,
        };
    }

    return {
        title: canResendInvitation
            ? `Resend the invitation to ${user.name}?`
            : `Send a password-set link to ${user.name}?`,
        description: canResendInvitation
            ? `A new activation link will be sent to ${user.email}. It expires in ${invitationExpiresInHours} hours and invalidates every older invitation.`
            : `A password-set link will be sent to ${user.email}. It expires in ${passwordResetExpiresInMinutes} minutes and replaces any previous link.`,
        label: canResendInvitation ? 'Send invitation' : 'Send link',
        destructive: false,
    };
});

/* One lifecycle write at a time; a refusal is shown on the page. */
const run = (
    method: 'post' | 'patch' | 'delete',
    url: string,
    data: Record<string, string | string[]> = {},
): void => {
    if (busy.value) {
        return;
    }

    busy.value = true;
    actionError.value = null;

    const options = {
        preserveScroll: true,
        onError: (errors: Record<string, string>) => {
            actionError.value =
                Object.values(errors)[0] ?? 'The action could not be completed. Try again.';
        },
        onFinish: () => {
            busy.value = false;
            confirming.value = null;
        },
    };

    if (method === 'delete') {
        router.delete(url, options);

        return;
    }

    router[method](url, data, options);
};

const confirm = (): void => {
    if (confirming.value === 'delete') {
        run('delete', `/users/${user.uuid}`);
    } else if (confirming.value === 'suspend') {
        run('post', '/users/bulk-status', { uuids: [user.uuid], status: 'suspended' });
    } else if (confirming.value === 'link') {
        run(
            'post',
            canResendInvitation
                ? `/users/${user.uuid}/invitation`
                : `/users/${user.uuid}/password-reset`,
        );
    }
};

const details = computed(() => [
    { icon: UserRound, label: 'Full name', value: user.name },
    { icon: Mail, label: 'Email', value: user.email },
    { icon: Calendar, label: 'Created', value: formatDateTime(user.created_at) || '—' },
    { icon: Mail, label: 'Email verified', value: user.email_verified ? 'Yes' : 'No' },
    {
        icon: KeyRound,
        label: 'Password change',
        value: user.must_change_password ? 'Required at next sign-in' : 'Not required',
    },
    { icon: Calendar, label: 'Invited', value: formatDateTime(user.invitation_sent_at) || '—' },
    { icon: Calendar, label: 'Activated', value: formatDateTime(user.activated_at) || '—' },
    ...(user.suspended_at === null
        ? []
        : [
              {
                  icon: ShieldOff,
                  label: 'Suspended',
                  value: formatDateTime(user.suspended_at) || '—',
              },
          ]),
]);
</script>

<template>
    <Head :title="`${user.name} · User`" />
    <PageHeader
        :title="user.name"
        :subtitle="user.username === null ? user.email : `${user.email} · @${user.username}`"
    >
        <template #actions>
            <Button v-if="canUpdate && !deleted" as-child variant="outline" size="header">
                <Link :href="`/users/${user.uuid}/edit`">
                    <Pencil class="size-4" aria-hidden="true" />
                    Edit
                </Link>
            </Button>
            <Button
                v-if="canResendInvitation || canSendPasswordReset"
                variant="outline"
                size="header"
                :disabled="busy"
                @click="confirming = 'link'"
            >
                <component
                    :is="canResendInvitation ? Mail : KeyRound"
                    class="size-4"
                    aria-hidden="true"
                />
                {{ canResendInvitation ? 'Resend invitation' : 'Send password-set link' }}
            </Button>
            <Button
                v-if="canSuspend && user.status === 'active' && !deleted"
                variant="warning"
                size="header"
                :disabled="busy || lastActiveAdmin"
                :title="
                    lastActiveAdmin
                        ? 'The last active super administrator cannot be suspended.'
                        : undefined
                "
                @click="confirming = 'suspend'"
            >
                <ShieldOff class="size-4" aria-hidden="true" />
                Suspend
            </Button>
            <Button
                v-if="canActivate && user.status === 'suspended' && !deleted"
                variant="outline"
                size="header"
                :disabled="busy"
                @click="run('post', '/users/bulk-status', { uuids: [user.uuid], status: 'active' })"
            >
                <Shield class="size-4" aria-hidden="true" />
                Activate
            </Button>
            <Button
                v-if="canRestore && deleted"
                variant="outline"
                size="header"
                :disabled="busy"
                @click="run('patch', `/users/${user.uuid}/restore`)"
            >
                <RotateCcw class="size-4" aria-hidden="true" />
                Restore
            </Button>
            <Button
                v-if="canDelete && !deleted"
                variant="destructive"
                size="header"
                :disabled="busy || lastActiveAdmin"
                :title="
                    lastActiveAdmin
                        ? 'The last active super administrator cannot be deleted.'
                        : undefined
                "
                @click="confirming = 'delete'"
            >
                <Trash2 class="size-4" aria-hidden="true" />
                Delete
            </Button>
        </template>
    </PageHeader>

    <div class="mt-4 flex max-w-4xl flex-col gap-6">
        <div class="flex flex-wrap gap-2">
            <UserStatusBadge :status="user.status" :label="user.status_label" />
            <Tag v-if="deleted" variant="destructive">Deleted</Tag>
        </div>

        <div
            v-if="actionError !== null"
            role="alert"
            class="border-aq-danger/30 bg-aq-danger/5 text-aq-danger-strong flex items-start gap-3 rounded-xl border px-4 py-3 text-sm"
        >
            <CircleX class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p class="min-w-0 flex-1 font-medium">{{ actionError }}</p>
            <button
                type="button"
                aria-label="Dismiss message"
                class="grid size-6 shrink-0 place-items-center rounded-md opacity-70 transition-opacity duration-150 hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                @click="actionError = null"
            >
                <X class="size-3.5" aria-hidden="true" />
            </button>
        </div>

        <Card>
            <CardHeader>
                <CardTitle>Account</CardTitle>
                <CardDescription>Lifecycle and contact details.</CardDescription>
            </CardHeader>
            <CardContent>
                <dl class="grid gap-5 sm:grid-cols-2">
                    <div v-for="detail in details" :key="detail.label" class="min-w-0">
                        <dt
                            class="text-surface-500 dark:text-surface-300 flex items-center gap-3 text-xs font-medium"
                        >
                            <component
                                :is="detail.icon"
                                class="text-surface-400 size-4 shrink-0"
                                aria-hidden="true"
                            />
                            {{ detail.label }}
                        </dt>
                        <dd class="text-surface-900 dark:text-surface-0 truncate ps-7 text-sm">
                            {{ detail.value }}
                        </dd>
                    </div>
                    <div class="min-w-0">
                        <dt
                            class="text-surface-500 dark:text-surface-300 flex items-center gap-3 text-xs font-medium"
                        >
                            <Shield class="text-surface-400 size-4 shrink-0" aria-hidden="true" />
                            Roles
                        </dt>
                        <dd class="flex flex-wrap gap-1 ps-7 text-sm">
                            <Tag v-for="role in user.roles" :key="role" variant="outline">
                                {{ role }}
                            </Tag>
                            <template v-if="user.roles.length === 0">—</template>
                        </dd>
                    </div>
                </dl>
            </CardContent>
        </Card>

        <UserAccessPanel
            :user="user"
            :catalog="catalog"
            :can-assign-roles="canAssignRoles"
            :can-assign-permissions="canAssignPermissions"
        />

        <div class="pb-2">
            <Button as-child variant="ghost" size="lg">
                <Link href="/users">Back to users</Link>
            </Button>
        </div>
    </div>

    <CrudDialog
        :open="confirming !== null"
        :title="dialog.title"
        :description="dialog.description"
        :confirm-label="busy ? 'Working…' : dialog.label"
        :confirm-variant="dialog.destructive ? 'destructive' : 'default'"
        :loading="busy"
        @update:open="(next) => !next && (confirming = null)"
        @confirm="confirm"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">{{ user.email }}</p>
    </CrudDialog>
</template>
