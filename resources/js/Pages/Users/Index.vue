<script setup lang="ts">
/**
 * The staff directory on the shared table kit. The URL owns the table state.
 * `status` selects the record state, `account_status` the staff lifecycle.
 */
import { computed, shallowRef } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import { Eye, Mail, Pencil, Plus, RotateCcw, ShieldCheck, ShieldOff, Trash2 } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import CrudFilters from '@/Components/DataTable/CrudFilters.vue';
import DataTableKit from '@/Components/DataTable/DataTableKit.vue';
import DataTableRowActions, {
    type DataTableRowAction,
} from '@/Components/DataTable/DataTableRowActions.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Tag } from '@/Components/ui/tag';
import { useStableRowActions } from '@/lib/row-actions';
import type { CrudFilterDef } from '@/lib/crud-filters';
import { useCrudTable } from '@/lib/crud-table';
import type { SimpleColumn } from '@/lib/data-table';
import { formatDateTime } from '@/lib/date';
import { tableErrorFrom } from '@/lib/table';
import SavedViewsMenu from '@/Modules/SavedViews/components/SavedViewsMenu.vue';
import {
    useUserBulkActions,
    type BulkFeedback,
} from '@/Modules/Users/composables/useUserBulkActions';
import ActionFeedback from './components/ActionFeedback.vue';
import UserBulkActions from './components/UserBulkActions.vue';
import UserStatusBadge from './components/UserStatusBadge.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

type ManagedUser = Modules.Users.Data.ManagedUserData;

const {
    rows,
    total,
    catalog,
    currentUserUuid,
    activeSuperAdminCount,
    canView,
    canCreate,
    canUpdate,
    canManageStatus,
    canDelete,
    canRestore,
    canExport,
    errors = undefined,
} = defineProps<{
    rows: ManagedUser[];
    total: number;
    catalog: Modules.Users.Data.UserAccessCatalogData;
    currentUserUuid: string;
    activeSuperAdminCount: number;
    canView: boolean;
    canCreate: boolean;
    canUpdate: boolean;
    canManageStatus: boolean;
    canAssignRoles: boolean;
    canDelete: boolean;
    canRestore: boolean;
    canExport: boolean;
    canBulkDelete: boolean;
    canBulkRestore: boolean;
    errors?: Record<string, string>;
}>();

const columns: SimpleColumn<ManagedUser>[] = [
    {
        accessorKey: 'name',
        header: 'Name',
        sortKey: 'name',
        hidable: false,
        className: 'min-w-[140px] max-w-[200px] sm:min-w-[150px]',
    },
    {
        accessorKey: 'email',
        header: 'Email',
        className: 'min-w-[170px] max-w-[220px]',
        hideBelow: 'sm',
    },
    {
        accessorKey: 'username',
        header: 'Username',
        sortKey: 'username',
        className: 'max-w-[120px] whitespace-nowrap text-surface-600 dark:text-surface-300',
        hideBelow: 'xl',
    },
    {
        accessorKey: 'roles',
        header: 'Roles',
        sortable: false,
        className: 'min-w-[110px]',
        hideBelow: 'sm',
    },
    { accessorKey: 'status', header: 'Status', sortKey: 'status', className: 'whitespace-nowrap' },
    {
        accessorKey: 'created_at',
        header: 'Created',
        align: 'right',
        width: 'w-38',
        className: 'whitespace-nowrap tabular-nums text-surface-600 dark:text-surface-300',
        hideBelow: 'xl',
    },
];

const {
    state,
    pending,
    error,
    activeFilterCount,
    hasActiveFilters,
    setFilters,
    apply,
    reset,
    exportUrl,
    kitProps,
} = useCrudTable({ endpoint: '/users', defaults: { sort: { field: 'created_at', order: -1 } } });

const feedback = shallowRef<BulkFeedback | null>(null);
const bulk = useUserBulkActions({
    onFeedback: (next) => {
        feedback.value = next;
    },
});
const { processing: bulkProcessing } = bulk;

const filters = computed<CrudFilterDef[]>(() => [
    {
        key: 'account_status',
        label: 'Account status',
        type: 'select',
        placeholder: 'Any status',
        options: [
            { value: 'active', label: 'Active' },
            { value: 'invited', label: 'Invited' },
            { value: 'suspended', label: 'Suspended' },
        ],
    },
    {
        key: 'role',
        label: 'Roles',
        type: 'multi-select',
        placeholder: 'Any role',
        options: catalog.roles.map((role) => ({ value: role.name, label: role.name })),
    },
    {
        key: 'permission',
        label: 'Permission',
        type: 'select',
        placeholder: 'Any permission',
        searchable: true,
        options: catalog.permissions.map((permission) => ({
            value: permission,
            label: permission,
        })),
    },
    {
        key: 'status',
        label: 'Records',
        type: 'select',
        placeholder: 'Active only',
        options: [
            { value: 'trashed', label: 'Deleted only' },
            { value: 'all', label: 'All (incl. deleted)' },
        ],
    },
    { key: 'created', label: 'Created', type: 'date-range' },
]);

const roleNames = computed(() => catalog.roles.map((role) => role.name));

/* Single-row writes are Inertia visits; one at a time. */
const mutating = shallowRef(false);
const dialog = shallowRef<{ type: 'suspend' | 'activate' | 'delete'; user: ManagedUser } | null>(
    null,
);
const dialogError = shallowRef<string | null>(null);

const COPY = {
    delete: {
        verb: 'Delete',
        description:
            'The account is soft-deleted and can be restored later. Access is removed immediately.',
        failure: 'The account could not be deleted. Try again.',
    },
    suspend: {
        verb: 'Suspend',
        description: 'The account is signed out and its API tokens are revoked until reactivated.',
        failure: 'The account status could not be changed. Try again.',
    },
    activate: {
        verb: 'Activate',
        description: 'The account regains access and can sign in again.',
        failure: 'The account status could not be changed. Try again.',
    },
} as const;

const openDialog = (type: 'suspend' | 'activate' | 'delete', user: ManagedUser): void => {
    dialogError.value = null;
    dialog.value = { type, user };
};

const closeDialog = (): void => {
    dialog.value = null;
};

const confirmDialog = (): void => {
    const current = dialog.value;

    if (current === null || mutating.value) {
        return;
    }

    mutating.value = true;
    dialogError.value = null;

    const options = {
        preserveScroll: true,
        onSuccess: closeDialog,
        onError: (next: Record<string, string>) => {
            dialogError.value = Object.values(next)[0] ?? COPY[current.type].failure;
        },
        onFinish: () => {
            mutating.value = false;
        },
    };

    if (current.type === 'delete') {
        router.delete(`/users/${current.user.uuid}`, options);

        return;
    }

    router.post(
        '/users/bulk-status',
        {
            uuids: [current.user.uuid],
            status: current.type === 'suspend' ? 'suspended' : 'active',
        },
        options,
    );
};

const runRow = (method: 'post' | 'patch', url: string): void => {
    if (mutating.value) {
        return;
    }

    mutating.value = true;
    feedback.value = null;

    router[method](
        url,
        {},
        {
            preserveScroll: true,
            onError: (next) => {
                feedback.value = {
                    tone: 'error',
                    message:
                        Object.values(next)[0] ?? 'The action could not be completed. Try again.',
                };
            },
            onFinish: () => {
                mutating.value = false;
            },
        },
    );
};

const isProtected = (row: ManagedUser): boolean =>
    row.uuid === currentUserUuid ||
    (row.is_super_admin && row.status === 'active' && activeSuperAdminCount === 1);

const actionsFor = (row: ManagedUser): DataTableRowAction[] => {
    const live = row.deleted_at === null;

    return [
        ...(canView ? [{ label: 'View', icon: Eye, href: `/users/${row.uuid}` }] : []),
        ...(canUpdate && live
            ? [{ label: 'Edit', icon: Pencil, href: `/users/${row.uuid}/edit` }]
            : []),
        ...(canManageStatus && live && row.status === 'invited'
            ? [
                  {
                      label: 'Resend invitation',
                      icon: Mail,
                      onSelect: () => runRow('post', `/users/${row.uuid}/invitation`),
                  },
              ]
            : []),
        ...(canManageStatus && live && row.status === 'active' && !isProtected(row)
            ? [{ label: 'Suspend', icon: ShieldOff, onSelect: () => openDialog('suspend', row) }]
            : []),
        ...(canManageStatus && live && row.status === 'suspended'
            ? [
                  {
                      label: 'Activate',
                      icon: ShieldCheck,
                      onSelect: () => openDialog('activate', row),
                  },
              ]
            : []),
        ...(canRestore && !live
            ? [
                  {
                      label: 'Restore',
                      icon: RotateCcw,
                      onSelect: () => runRow('patch', `/users/${row.uuid}/restore`),
                  },
              ]
            : []),
        ...(canDelete && live && !isProtected(row)
            ? [
                  {
                      label: 'Delete',
                      icon: Trash2,
                      destructive: true,
                      onSelect: () => openDialog('delete', row),
                  },
              ]
            : []),
    ];
};

const rowState = (row: ManagedUser): 'default' | 'deleted' =>
    row.deleted_at !== null ? 'deleted' : 'default';
const selectionLabel = (row: ManagedUser): string => `${row.name} (${row.email})`;
const actionsOf = useStableRowActions(() => rows, actionsFor);
</script>

<template>
    <Head title="Users" />
    <PageHeader title="Users" :subtitle="`${total} users match the current view`" />

    <ActionFeedback class="mt-4" :feedback="feedback" @dismiss="feedback = null" />

    <DataTableKit
        class="mt-4"
        v-bind="kitProps"
        :columns="columns"
        :data="rows"
        :total="total"
        :per-page-options="[10, 15, 25, 50, 100]"
        :loading="pending"
        :busy="mutating || bulkProcessing"
        :action-error="error ?? tableErrorFrom(errors)"
        title="All users"
        description="Staff accounts, their roles and their lifecycle state."
        :filter-count="activeFilterCount"
        :has-active-filters="hasActiveFilters"
        :export-formats="canExport ? ['csv', 'xlsx', 'pdf'] : []"
        :export-href="canExport ? exportUrl : undefined"
        :row-state="rowState"
        :selection-label="selectionLabel"
        empty-title="No users match your filters"
        empty-description="Try a different search, remove a filter, or clear everything to see the full directory."
    >
        <template #actions>
            <Button v-if="canCreate" as-child class="h-9">
                <Link href="/users/create">
                    <Plus class="size-4" aria-hidden="true" />
                    Add user
                </Link>
            </Button>
        </template>
        <template #filters>
            <CrudFilters :defs="filters" :state="state" :disabled="pending" @change="setFilters" />
        </template>
        <template #views>
            <SavedViewsMenu resource="users" :state="state" @apply="apply" />
        </template>
        <template #bulkActions="{ rows: selected }">
            <UserBulkActions
                :rows="selected"
                :roles="roleNames"
                :current-user-uuid="currentUserUuid"
                :active-super-admin-count="activeSuperAdminCount"
                :processing="bulkProcessing"
                :can-assign-roles="canAssignRoles"
                :can-delete="canBulkDelete"
                :can-restore="canBulkRestore"
                :can-manage-status="canManageStatus"
                @change-status="bulk.changeStatus"
                @assign-role="bulk.assignRole"
                @invite="bulk.resendInvitations"
                @remove="bulk.deleteRows"
                @restore="bulk.restoreRows"
            />
        </template>
        <template #cell-name="{ row }">
            <span class="flex min-w-0 flex-col">
                <span class="flex min-w-0 items-center gap-2">
                    <span class="text-surface-900 dark:text-surface-0 truncate font-medium">
                        {{ row.name }}
                    </span>
                    <Tag v-if="row.deleted_at !== null" variant="destructive">Deleted</Tag>
                </span>
                <span class="text-surface-500 dark:text-surface-300 truncate text-xs sm:hidden">
                    {{ row.email }}
                </span>
            </span>
        </template>
        <template #cell-email="{ row }">
            <span class="text-surface-600 dark:text-surface-300 block truncate" :title="row.email">
                {{ row.email }}
            </span>
        </template>
        <template #cell-username="{ row }">
            <span class="block truncate">{{ row.username ?? '—' }}</span>
        </template>
        <template #cell-roles="{ row }">
            <span class="flex flex-wrap gap-1">
                <Tag v-for="role in row.roles" :key="role" variant="outline">{{ role }}</Tag>
                <template v-if="row.roles.length === 0">—</template>
            </span>
        </template>
        <template #cell-status="{ row }">
            <UserStatusBadge :status="row.status" :label="row.status_label" />
        </template>
        <template #cell-created_at="{ row }">{{ formatDateTime(row.created_at) || '—' }}</template>
        <template #rowActions="{ row }">
            <DataTableRowActions :label="`Actions for ${row.name}`" :actions="actionsOf(row)" />
        </template>
        <template v-if="hasActiveFilters" #emptyAction>
            <Button variant="outline" size="lg" @click="reset">Clear all filters</Button>
        </template>
    </DataTableKit>

    <CrudDialog
        :open="dialog !== null"
        :title="dialog ? `${COPY[dialog.type].verb} ${dialog.user.name}?` : ''"
        :description="dialog ? COPY[dialog.type].description : undefined"
        :confirm-label="dialog ? COPY[dialog.type].verb : 'Confirm'"
        :confirm-variant="dialog?.type === 'activate' ? 'default' : 'destructive'"
        :loading="mutating"
        :error="dialogError"
        @update:open="(next) => !next && closeDialog()"
        @confirm="confirmDialog"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">{{ dialog?.user.email }}</p>
    </CrudDialog>
</template>
