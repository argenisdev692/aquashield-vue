<script setup lang="ts">
/** The contact form inbox on the shared table kit. The URL owns the table state. */
import { computed } from 'vue';
import { Head } from '@inertiajs/vue3';
import { Eye, Mail, MailOpen, RotateCcw, Trash2 } from '@lucide/vue';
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
import { tableDefaultsFrom, tableErrorFrom } from '@/lib/table';
import { useContactSupportActions } from '@/Modules/ContactSupport/composables/useContactSupportActions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

type ContactMessage = Modules.ContactSupport.Data.ContactSupportData;

const {
    messages,
    filters,
    canView,
    canUpdate,
    canDelete,
    canRestore,
    canBulkDelete,
    canBulkRestore,
    errors = undefined,
} = defineProps<{
    messages: Modules.ContactSupport.Data.ContactSupportCollectionData;
    filters: Modules.ContactSupport.Data.ContactSupportFilterData;
    canView: boolean;
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
    canBulkDelete: boolean;
    canBulkRestore: boolean;
    /** Inertia's shared validation bag for a malformed table URL. */
    errors?: Record<string, string>;
}>();

const columns: SimpleColumn<ContactMessage>[] = [
    {
        accessorKey: 'full_name',
        header: 'From',
        sortKey: 'last_name',
        hidable: false,
        className: 'max-w-56',
    },
    { accessorKey: 'subject', header: 'Subject', className: 'max-w-80', hideBelow: 'sm' },
    { accessorKey: 'is_read', header: 'Status', sortable: false, className: 'whitespace-nowrap' },
    {
        accessorKey: 'created_at',
        header: 'Received',
        align: 'right',
        width: 'w-38',
        className: 'whitespace-nowrap tabular-nums text-surface-600 dark:text-surface-300',
    },
];

const filterDefs: CrudFilterDef[] = [
    {
        key: 'status',
        label: 'Status',
        type: 'select',
        placeholder: 'Any status',
        options: [
            { value: 'unread', label: 'Unread' },
            { value: 'read', label: 'Read' },
        ],
    },
    {
        key: 'trashed',
        label: 'Records',
        type: 'select',
        placeholder: 'Active only',
        options: [{ value: '1', label: 'Deleted only' }],
    },
];

const {
    state,
    pending,
    error,
    retry,
    activeFilterCount,
    hasActiveFilters,
    setFilters,
    reset,
    kitProps,
} = useCrudTable({ endpoint: '/contact-supports', defaults: tableDefaultsFrom(filters) });

const {
    busy,
    actionError,
    pendingDelete,
    deletePending,
    deleteError,
    markRead,
    restore,
    bulkDelete,
    bulkRestore,
    askDelete,
    cancelDelete,
    confirmDelete,
} = useContactSupportActions();

const subtitle = computed(() => {
    const matches = messages.total === 1 ? 'message matches' : 'messages match';
    const scope = filters.trashed
        ? 'Showing deleted messages only.'
        : 'Deleted messages are excluded.';

    return `${messages.total} ${matches} the current view. ${scope}`;
});

const uuidsOf = (rows: ContactMessage[]): string[] => rows.map((row) => row.uuid);

const actionsFor = (row: ContactMessage): DataTableRowAction[] => {
    const live = row.deleted_at === null;

    return [
        ...(canView ? [{ label: 'View', icon: Eye, href: `/contact-supports/${row.uuid}` }] : []),
        ...(canUpdate && live
            ? [
                  {
                      label: row.is_read ? 'Mark as unread' : 'Mark as read',
                      icon: row.is_read ? Mail : MailOpen,
                      onSelect: () => markRead(row.uuid, !row.is_read),
                  },
              ]
            : []),
        ...(canRestore && !live
            ? [{ label: 'Restore', icon: RotateCcw, onSelect: () => restore(row.uuid) }]
            : []),
        ...(canDelete && live
            ? [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: () => askDelete(row) }]
            : []),
    ];
};

const rowState = (row: ContactMessage): 'default' | 'deleted' =>
    row.deleted_at !== null ? 'deleted' : 'default';
const selectionLabel = (row: ContactMessage): string => `${row.full_name}: ${row.subject}`;
const actionsOf = useStableRowActions(() => messages.data, actionsFor);
</script>

<template>
    <Head title="Contact inbox" />
    <PageHeader title="Contact inbox" :subtitle="subtitle" />

    <DataTableKit
        class="mt-4"
        v-bind="kitProps"
        :columns="columns"
        :data="messages.data"
        :total="messages.total"
        :page="messages.current_page"
        :per-page="messages.per_page"
        :loading="pending"
        :busy="busy || deletePending"
        :error="error"
        :retryable="error !== null"
        :action-error="actionError ?? tableErrorFrom(errors)"
        @retry="retry"
        title="Messages"
        description="Sent through the public contact form."
        search-placeholder="Search name, email or subject…"
        :filter-count="activeFilterCount"
        :has-active-filters="hasActiveFilters"
        :export-formats="[]"
        :row-state="rowState"
        :selection-label="selectionLabel"
        :can-bulk-delete="canBulkDelete"
        :can-bulk-restore="canBulkRestore"
        delete-description="Selected messages are soft-deleted and can be restored later."
        :empty-title="hasActiveFilters ? 'No messages match your filters' : 'No messages yet'"
        :empty-description="
            hasActiveFilters
                ? 'Try another search or remove a filter.'
                : 'Messages sent through the contact form appear here.'
        "
        @bulk-delete="(rows) => bulkDelete(uuidsOf(rows))"
        @bulk-restore="(rows) => bulkRestore(uuidsOf(rows))"
    >
        <template #filters>
            <CrudFilters
                :defs="filterDefs"
                :state="state"
                :disabled="pending"
                @change="setFilters"
            />
        </template>
        <template #cell-full_name="{ row }">
            <span class="flex min-w-0 flex-col">
                <span
                    class="text-surface-900 dark:text-surface-0 truncate"
                    :class="row.is_read ? 'font-medium' : 'font-bold'"
                >
                    {{ row.full_name }}
                </span>
                <span class="text-surface-600 dark:text-surface-300 truncate text-xs">
                    {{ row.email }}
                </span>
                <!-- The subject column is hidden on a phone. -->
                <span class="truncate text-xs sm:hidden">{{ row.subject }}</span>
                <Tag v-if="row.deleted_at !== null" variant="destructive">Deleted</Tag>
            </span>
        </template>
        <template #cell-subject="{ row }">
            <span
                class="block truncate"
                :class="row.is_read ? undefined : 'font-semibold'"
                :title="row.subject"
            >
                {{ row.subject }}
            </span>
        </template>
        <template #cell-is_read="{ row }">
            <Tag :variant="row.is_read ? 'default' : 'warning'">
                {{ row.is_read ? 'Read' : 'Unread' }}
            </Tag>
        </template>
        <template #cell-created_at="{ row }">{{ formatDateTime(row.created_at) || '—' }}</template>
        <template #rowActions="{ row }">
            <DataTableRowActions
                :label="`Actions for the message from ${row.full_name}`"
                :actions="actionsOf(row)"
            />
        </template>
        <template v-if="hasActiveFilters" #emptyAction>
            <Button variant="outline" size="lg" @click="reset">Clear all filters</Button>
        </template>
    </DataTableKit>

    <CrudDialog
        :open="pendingDelete !== null"
        title="Delete this message?"
        description="The message is soft-deleted and can be restored later."
        confirm-label="Delete message"
        confirm-variant="destructive"
        :loading="deletePending"
        :error="deleteError"
        @update:open="(next) => !next && cancelDelete()"
        @confirm="confirmDelete"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">
            From {{ pendingDelete?.full_name }}
        </p>
    </CrudDialog>
</template>
