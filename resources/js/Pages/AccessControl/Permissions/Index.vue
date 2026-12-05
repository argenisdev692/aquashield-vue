<script setup lang="ts">
/**
 * The permission catalogue. One editable field, so create and rename are
 * dialogs. Seeded rows are system rows and read-only.
 */
import { computed, shallowRef } from 'vue';
import { Head, router, usePage } from '@inertiajs/vue3';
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
import { accessControlUrls } from '@/Modules/AccessControl/endpoints';
import FlushCacheButton from '../components/FlushCacheButton.vue';
import PermissionDialog from './components/PermissionDialog.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

type Permission = Modules.AccessControl.Data.PermissionData;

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
    rows: Permission[];
    total: number;
    filterOptions: Modules.AccessControl.Data.FilterOptionsData;
    canCreate: boolean;
    canUpdate: boolean;
    canDelete: boolean;
    canExport: boolean;
    canResetCache: boolean;
    errors?: Record<string, string>;
}>();

const columns: SimpleColumn<Permission>[] = [
    { accessorKey: 'name', header: 'Permission', hidable: false },
    { accessorKey: 'group', header: 'Group', sortable: false, width: 'w-44' },
    {
        accessorKey: 'roles_count',
        header: 'Roles',
        align: 'right',
        width: 'w-24',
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
        key: 'group',
        label: 'Group',
        type: 'select',
        placeholder: 'Any group',
        searchable: true,
        options: filterOptions.groups.map((group) => ({ value: group, label: group })),
    },
    {
        key: 'role',
        label: 'Role',
        type: 'select',
        placeholder: 'Any role',
        options: filterOptions.roles.map((role) => ({ value: role, label: role })),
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
    endpoint: accessControlUrls.permissions,
    defaults: { sort: { field: 'name', order: 1 } },
});

const { reset: resetCache, resetting } = usePermissionCacheReset();

/* `null` is closed; an empty object creates, a `permission` renames. */
const editor = shallowRef<{ permission?: Permission } | null>(null);
const deleteTarget = shallowRef<Permission | null>(null);
const deletePending = shallowRef(false);
const deleteError = shallowRef<string | null>(null);

const askDelete = (permission: Permission): void => {
    deleteError.value = null;
    deleteTarget.value = permission;
};

const confirmDelete = (): void => {
    const target = deleteTarget.value;

    if (target === null || deletePending.value) {
        return;
    }

    deletePending.value = true;
    deleteError.value = null;
    router.delete(accessControlUrls.permission(target.uuid), {
        data: { return_to: page.url },
        preserveScroll: true,
        ...writeFailureHandlers((message) => {
            deleteError.value = message;
        }, 'The permission could not be deleted.'),
        onSuccess: () => {
            deleteTarget.value = null;
        },
        onFinish: () => {
            deletePending.value = false;
        },
    });
};

const actionsFor = (row: Permission): DataTableRowAction[] =>
    row.is_system
        ? []
        : [
              ...(canUpdate
                  ? [
                        {
                            label: 'Rename',
                            icon: Pencil,
                            onSelect: () => {
                                editor.value = { permission: row };
                            },
                        },
                    ]
                  : []),
              ...(canDelete
                  ? [
                        {
                            label: 'Delete',
                            icon: Trash2,
                            destructive: true,
                            onSelect: () => askDelete(row),
                        },
                    ]
                  : []),
          ];
const actionsOf = useStableRowActions(() => rows, actionsFor);
</script>

<template>
    <Head title="Permissions" />
    <PageHeader title="Permissions" />

    <DataTableKit
        class="mt-4"
        v-bind="kitProps"
        :columns="columns"
        :data="rows"
        :total="total"
        :loading="pending"
        :busy="deletePending || resetting"
        :action-error="error ?? tableErrorFrom(errors)"
        title="All permissions"
        description="The capability catalogue. System rows are referenced by route middleware and cannot be renamed or deleted; custom rows can."
        :filter-count="activeFilterCount"
        :has-active-filters="hasActiveFilters"
        :export-formats="canExport ? ['csv', 'xlsx', 'pdf'] : []"
        :export-href="canExport ? exportUrl : undefined"
    >
        <template #actions>
            <FlushCacheButton v-if="canResetCache" :resetting="resetting" @reset="resetCache" />
            <Button v-if="canCreate" size="toolbar" @click="editor = {}">
                <Plus class="size-3.5" aria-hidden="true" />
                New permission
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
        <template #cell-group="{ row }">
            <Tag variant="outline" class="font-mono">{{ row.group }}</Tag>
        </template>
        <template #cell-roles_count="{ row }">{{ row.roles_count }}</template>
        <template #cell-users_count="{ row }">{{ row.users_count }}</template>
        <template #cell-created_at="{ row }">{{ formatDateTime(row.created_at) || '—' }}</template>
        <template #rowActions="{ row }">
            <DataTableRowActions :label="`Actions for ${row.name}`" :actions="actionsOf(row)" />
        </template>
    </DataTableKit>

    <PermissionDialog
        v-if="editor !== null"
        :key="editor.permission?.uuid ?? 'create'"
        :permission="editor.permission"
        :return-to="page.url"
        @close="editor = null"
    />

    <CrudDialog
        :open="deleteTarget !== null"
        title="Delete permission"
        description="The permission and its links are removed. This cannot be undone."
        confirm-label="Delete permission"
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
            A permission assigned to a role or a user cannot be deleted until those grants are
            removed.
        </p>
    </CrudDialog>
</template>
