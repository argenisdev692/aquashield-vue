<script setup lang="ts">
/**
 * Server-first role catalogue. The URL owns search, filters, sort and page.
 * Delete is the only irreversible action; the server re-checks the system and
 * assigned guards.
 */
import { computed, shallowRef } from 'vue';
import { Head, Link, router, usePage } from '@inertiajs/vue3';
import { Pencil, Plus, Trash2 } from '@lucide/vue';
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
import { writeFailureHandlers } from '@/lib/inertia-errors';
import { tableErrorFrom } from '@/lib/table';
import { usePermissionCacheReset } from '@/Modules/AccessControl/composables/usePermissionCacheReset';
import { accessControlUrls, withReturnTo } from '@/Modules/AccessControl/endpoints';
import FlushCacheButton from '../components/FlushCacheButton.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

type Role = Modules.AccessControl.Data.RoleData;

const {
    rows,
    total,
    filterOptions,
    canCreate,
    canUpdate,
    canDelete,
    canExport,
    canResetCache,
    errors = undefined,
} = defineProps<{
    rows: Role[];
    total: number;
    filterOptions: Modules.AccessControl.Data.FilterOptionsData;
    canCreate: boolean;
    canUpdate: boolean;
    canDelete: boolean;
    canExport: boolean;
    canResetCache: boolean;
    errors?: Record<string, string>;
}>();

const columns: SimpleColumn<Role>[] = [
    { accessorKey: 'name', header: 'Role', hidable: false },
    {
        accessorKey: 'permissions_count',
        header: 'Permissions',
        align: 'right',
        width: 'w-32',
        className: 'tabular-nums',
    },
    {
        accessorKey: 'users_count',
        header: 'Users',
        align: 'right',
        width: 'w-24',
        className: 'tabular-nums',
    },
    {
        accessorKey: 'created_at',
        header: 'Created',
        align: 'right',
        width: 'w-44',
        hideBelow: 'sm',
        className: 'whitespace-nowrap tabular-nums',
    },
];

const filters = computed<CrudFilterDef[]>(() => [
    {
        key: 'type',
        label: 'Type',
        type: 'select',
        placeholder: 'Any type',
        options: [
            { value: 'system', label: 'System' },
            { value: 'custom', label: 'Custom' },
        ],
    },
    {
        key: 'permission',
        label: 'Permission',
        type: 'select',
        placeholder: 'Any permission',
        searchable: true,
        options: filterOptions.permissions.map((permission) => ({
            value: permission,
            label: permission,
        })),
    },
    { key: 'created', label: 'Created', type: 'date-range' },
]);

const page = usePage();
const {
    state,
    pending,
    error,
    activeFilterCount,
    hasActiveFilters,
    setFilters,
    exportUrl,
    kitProps,
} = useCrudTable({
    endpoint: accessControlUrls.roles,
    defaults: { sort: { field: 'name', order: 1 } },
});

const { reset: resetCache, resetting } = usePermissionCacheReset();

const createHref = computed(() => withReturnTo(accessControlUrls.roleCreate, page.url));

const deleteTarget = shallowRef<Role | null>(null);
const deletePending = shallowRef(false);
const deleteError = shallowRef<string | null>(null);

const askDelete = (role: Role): void => {
    deleteError.value = null;
    deleteTarget.value = role;
};

const confirmDelete = (): void => {
    const target = deleteTarget.value;

    if (target === null || deletePending.value) {
        return;
    }

    deletePending.value = true;
    deleteError.value = null;
    router.delete(accessControlUrls.role(target.uuid), {
        /* Read at submit time, so the server returns to the view on screen. */
        data: { return_to: page.url },
        preserveScroll: true,
        ...writeFailureHandlers((message) => {
            deleteError.value = message;
        }, 'The role could not be deleted.'),
        onSuccess: () => {
            deleteTarget.value = null;
        },
        onFinish: () => {
            deletePending.value = false;
        },
    });
};

const actionsFor = (row: Role): DataTableRowAction[] => [
    ...(canUpdate
        ? [
              {
                  label: 'Edit',
                  icon: Pencil,
                  href: withReturnTo(accessControlUrls.roleEdit(row.uuid), page.url),
              },
          ]
        : []),
    ...(canDelete && !row.is_system
        ? [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: () => askDelete(row) }]
        : []),
];
const actionsOf = useStableRowActions(() => rows, actionsFor);
</script>

<template>
    <Head title="Roles" />
    <PageHeader title="Roles" />

    <DataTableKit
        class="mt-4"
        v-bind="kitProps"
        :columns="columns"
        :data="rows"
        :total="total"
        :loading="pending"
        :busy="deletePending || resetting"
        :action-error="error ?? tableErrorFrom(errors)"
        title="All roles"
        description="The role catalogue and the permission set each role carries. System roles keep their names; their permissions remain editable."
        :filter-count="activeFilterCount"
        :has-active-filters="hasActiveFilters"
        :export-formats="canExport ? ['csv', 'xlsx', 'pdf'] : []"
        :export-href="canExport ? exportUrl : undefined"
    >
        <template #actions>
            <FlushCacheButton v-if="canResetCache" :resetting="resetting" @reset="resetCache" />
            <Button v-if="canCreate" as-child size="toolbar">
                <Link :href="createHref">
                    <Plus class="size-3.5" aria-hidden="true" />
                    New role
                </Link>
            </Button>
        </template>
        <template #filters>
            <CrudFilters :defs="filters" :state="state" :disabled="pending" @change="setFilters" />
        </template>
        <template #cell-name="{ row }">
            <span class="flex min-w-0 flex-col items-start gap-1">
                <span
                    class="text-surface-900 dark:text-surface-0 max-w-full truncate font-mono text-sm font-medium"
                >
                    {{ row.name }}
                </span>
                <Tag :variant="row.is_system ? 'outline' : 'default'">
                    {{ row.is_system ? 'system' : 'custom' }}
                </Tag>
            </span>
        </template>
        <template #cell-permissions_count="{ row }">{{ row.permissions_count }}</template>
        <template #cell-users_count="{ row }">{{ row.users_count }}</template>
        <template #cell-created_at="{ row }">{{ formatDateTime(row.created_at) || '—' }}</template>
        <template #rowActions="{ row }">
            <DataTableRowActions :label="`Actions for ${row.name}`" :actions="actionsOf(row)" />
        </template>
    </DataTableKit>

    <CrudDialog
        :open="deleteTarget !== null"
        title="Delete role"
        description="The role and its permission links are removed. This cannot be undone."
        confirm-label="Delete role"
        confirm-variant="destructive"
        :loading="deletePending"
        :error="deleteError"
        @update:open="(next) => !next && (deleteTarget = null)"
        @confirm="confirmDelete"
    >
        <p class="text-surface-700 dark:text-surface-200 text-sm">
            Delete <strong class="font-mono">{{ deleteTarget?.name }}</strong
            >?
        </p>
        <p class="text-surface-600 dark:text-surface-300 mt-2 text-xs">
            A role assigned to users cannot be deleted until those users are reassigned.
        </p>
    </CrudDialog>
</template>
