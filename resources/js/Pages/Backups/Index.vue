<script setup lang="ts">
/**
 * Backup archives on the shared table kit. Queuing a run goes through the module
 * composable and answers in place, so the current view is never lost.
 */
import { computed, shallowRef } from 'vue';
import { Head } from '@inertiajs/vue3';
import { Database, Eye, Package, TriangleAlert } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import CrudFilters from '@/Components/DataTable/CrudFilters.vue';
import DataTableKit from '@/Components/DataTable/DataTableKit.vue';
import DataTableRowActions from '@/Components/DataTable/DataTableRowActions.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Tag } from '@/Components/ui/tag';
import type { CrudFilterDef } from '@/lib/crud-filters';
import { useBulkActions, useCrudTable } from '@/lib/crud-table';
import type { SimpleColumn } from '@/lib/data-table';
import { formatUtcDateTime } from '@/lib/date';
import { tableErrorFrom } from '@/lib/table';
import { useRunBackup } from '@/Modules/Backups/composables/useRunBackup';
import SavedViewsMenu from '@/Modules/SavedViews/components/SavedViewsMenu.vue';
import { bulkDeleteError, bulkRestoreError } from './bulk-selection';

defineOptions({ layout: AppLayout, inheritAttrs: false });

type BackupArchive = Modules.Backups.Data.BackupArchiveData;

const {
    rows,
    total,
    disks,
    currentPage,
    can,
    errors = undefined,
} = defineProps<{
    rows: BackupArchive[];
    total: number;
    currentPage: number;
    disks: string[];
    can: {
        create: boolean;
        delete: boolean;
        bulk_delete: boolean;
        restore: boolean;
        bulk_restore: boolean;
        download: boolean;
        export: boolean;
        view: boolean;
    };
    /** Inertia's shared 422 bag for a malformed table URL. */
    errors?: Record<string, string>;
}>();

const columns: SimpleColumn<BackupArchive>[] = [
    { accessorKey: 'filename', header: 'Archive' },
    { accessorKey: 'disk', header: 'Disk', className: 'whitespace-nowrap', hideBelow: 'md' },
    {
        accessorKey: 'taken_at',
        header: 'Taken',
        align: 'right',
        width: 'w-44',
        className: 'whitespace-nowrap tabular-nums',
        hideBelow: 'sm',
    },
    /* Shown as a human label; sorted by the numeric field the server allows. */
    {
        accessorKey: 'size_human',
        sortKey: 'size_bytes',
        header: 'Size',
        align: 'right',
        width: 'w-24',
        className: 'whitespace-nowrap tabular-nums',
        hideBelow: 'xl',
    },
    {
        accessorKey: 'age_days',
        header: 'Age',
        sortable: false,
        align: 'right',
        width: 'w-20',
        className: 'whitespace-nowrap tabular-nums',
        hideBelow: 'xl',
    },
];

const filters = computed<CrudFilterDef[]>(() => [
    {
        key: 'status',
        label: 'Status',
        type: 'select',
        placeholder: 'Active',
        options: [
            { value: 'trashed', label: 'Quarantined' },
            { value: 'all', label: 'All (incl. quarantined)' },
        ],
    },
    {
        key: 'disk',
        label: 'Destination',
        type: 'select',
        placeholder: 'Any disk',
        options: disks.map((disk) => ({ value: disk, label: disk })),
    },
    { key: 'taken', label: 'Taken (UTC)', type: 'date-range', timeZone: 'UTC' },
]);

const {
    state,
    pending,
    error,
    activeFilterCount,
    hasActiveFilters,
    setFilter,
    setFilters,
    apply,
    reset,
    exportUrl,
    kitProps,
} = useCrudTable({ endpoint: '/backups', defaults: { sort: { field: 'taken_at', order: -1 } } });

/*
 * The server defaults to active archives. That default must stay visible, or an
 * empty list reads as "no backups" while quarantined ones exist.
 */
const activeOnly = computed(() =>
    [undefined, null, '', 'active'].some((value) => value === state.value.filters.status),
);

const {
    processing,
    error: bulkError,
    deleteRows,
    restoreRows,
} = useBulkActions({
    deleteUrl: can.bulk_delete ? '/backups/bulk-delete' : undefined,
    restoreUrl: can.bulk_restore ? '/backups/bulk-restore' : undefined,
});

const selectionError = shallowRef<string | null>(null);

const deleteSelected = (selected: BackupArchive[]): void => {
    selectionError.value = bulkDeleteError(selected);

    if (selectionError.value === null) {
        deleteRows(selected);
    }
};

const restoreSelected = (selected: BackupArchive[]): void => {
    selectionError.value = bulkRestoreError(selected);

    if (selectionError.value === null) {
        restoreRows(selected);
    }
};

const {
    run,
    reset: resetRun,
    pending: runPending,
    polling: runPolling,
    status: runStatus,
    error: runError,
} = useRunBackup();

const confirmRunOpen = shallowRef(false);
const runActive = computed(() => runStatus.value === 'queued' || runStatus.value === 'running');
const runSucceeded = computed(() => runStatus.value === 'succeeded');
const runFailed = computed(() => runStatus.value === 'failed' || runStatus.value === 'skipped');

/* Reset first, so a late answer cannot greet the next attempt as stale news. */
const openRunDialog = (): void => {
    if (!runPolling.value) {
        resetRun();
    }

    confirmRunOpen.value = true;
};

const dialog = computed(() => {
    if (runSucceeded.value) {
        return {
            title: 'Backup complete',
            description: 'The run finished and the archive list has been refreshed.',
            body: 'The newest archive is now available in the list.',
        };
    }

    if (runFailed.value) {
        return {
            title: 'Backup not completed',
            description: 'The run ended without creating a new archive.',
            body: null,
        };
    }

    if (runActive.value) {
        const running = runStatus.value === 'running';

        return {
            title: running ? 'Backup running' : 'Backup queued',
            description: running
                ? 'The database dump is running. This page updates when it finishes.'
                : 'The dump is waiting for or running on a heavy-queue worker. Status refreshes automatically.',
            body: 'You can keep working while the run completes. Polling stops automatically at the terminal state.',
        };
    }

    return {
        title: 'Run a database backup?',
        description:
            'This queues a database-only dump and writes a new archive to the backup disk.',
        body: 'The newest archive is protected until the next successful run. Quarantine stays reversible, and no existing archive is touched.',
    };
});

const rowState = (row: BackupArchive): 'default' | 'deleted' =>
    row.is_trashed ? 'deleted' : 'default';
const selectionLabel = (row: BackupArchive): string => `${row.filename} (${row.disk})`;
</script>

<template>
    <Head title="Database backups" />
    <PageHeader title="Database backups" />

    <div
        v-if="runFailed && !confirmRunOpen"
        role="alert"
        class="border-aq-danger/40 bg-aq-danger/10 mt-4 flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center"
    >
        <TriangleAlert class="text-aq-danger-strong size-5 shrink-0" aria-hidden="true" />
        <p class="text-aq-danger-strong min-w-0 flex-1 text-sm font-medium">
            {{ runError ?? 'The last backup run did not complete.' }}
        </p>
        <Button size="sm" variant="outline" @click="openRunDialog">Run again</Button>
    </div>

    <div
        v-if="activeOnly"
        class="border-aq-shell-line bg-surface-0 text-surface-600 dark:bg-surface-900 dark:text-surface-300 mt-4 flex flex-col gap-2 rounded-xl border px-4 py-3 text-sm shadow-sm sm:flex-row sm:items-center sm:justify-between"
    >
        <p>
            <span class="text-surface-900 dark:text-surface-0 font-medium">
                Active archives only.
            </span>
            Quarantined archives are hidden by default.
        </p>
        <Button size="sm" variant="outline" @click="setFilter('status', 'all')">
            Show all archives
        </Button>
    </div>

    <DataTableKit
        class="mt-4"
        v-bind="kitProps"
        :page="currentPage"
        :columns="columns"
        :data="rows"
        :total="total"
        :loading="pending"
        :busy="processing || runPending"
        :action-error="selectionError ?? bulkError ?? error ?? tableErrorFrom(errors)"
        title="Database backups"
        description="Database-only dumps. Quarantine is reversible; the newest archive is protected."
        :filter-count="activeFilterCount"
        :has-active-filters="hasActiveFilters"
        :export-formats="can.export ? ['csv', 'xlsx', 'pdf'] : []"
        :export-href="can.export ? exportUrl : undefined"
        :row-state="rowState"
        :selection-label="selectionLabel"
        :can-bulk-delete="can.bulk_delete"
        :can-bulk-restore="can.bulk_restore"
        delete-description="Quarantined archives can be restored until their retention window expires. This action is applied to every selected row."
        :empty-title="activeOnly && !hasActiveFilters ? 'No active archives' : undefined"
        :empty-description="
            activeOnly && !hasActiveFilters
                ? 'Quarantined archives are hidden by the active-only default. Use “Show all archives” to include them.'
                : undefined
        "
        @selection-change="selectionError = null"
        @bulk-delete="deleteSelected"
        @bulk-restore="restoreSelected"
    >
        <template #actions>
            <Button
                v-if="can.create"
                class="h-9"
                :disabled="pending || runPending"
                @click="openRunDialog"
            >
                <Database class="size-4" aria-hidden="true" />
                Run backup
            </Button>
        </template>
        <template #filters>
            <CrudFilters :defs="filters" :state="state" :disabled="pending" @change="setFilters" />
        </template>
        <template #views>
            <SavedViewsMenu resource="backups" :state="state" @apply="apply" />
        </template>
        <template #cell-filename="{ row }">
            <div class="flex min-w-0 items-center gap-2">
                <Package class="text-surface-400 size-4" aria-hidden="true" />
                <div class="min-w-0">
                    <p
                        class="text-surface-900 dark:text-surface-0 truncate font-mono text-sm font-medium"
                    >
                        {{ row.filename }}
                    </p>
                    <div class="mt-1 flex flex-wrap items-center gap-1">
                        <Tag v-if="row.is_newest">Newest</Tag>
                        <Tag v-if="row.is_trashed" variant="warning">Quarantined</Tag>
                    </div>
                </div>
            </div>
        </template>
        <template #cell-disk="{ row }">{{ row.disk }}</template>
        <template #cell-taken_at="{ row }">{{ formatUtcDateTime(row.taken_at) }}</template>
        <template #cell-size_human="{ row }">{{ row.size_human }}</template>
        <template #cell-age_days="{ row }">
            {{ row.age_days === 0 ? 'Today' : `${row.age_days} d` }}
        </template>
        <template v-if="can.view" #rowActions="{ row }">
            <DataTableRowActions
                :label="`Actions for ${row.filename}`"
                :actions="[{ label: 'View', icon: Eye, href: `/backups/${row.uuid}` }]"
            />
        </template>
        <template #emptyAction>
            <Button v-if="hasActiveFilters" variant="outline" @click="reset">Clear filters</Button>
            <Button v-else-if="activeOnly" variant="outline" @click="setFilter('status', 'all')">
                Show all archives
            </Button>
            <Button
                v-else-if="can.create"
                variant="outline"
                :disabled="pending || runPending"
                @click="openRunDialog"
            >
                Run the first backup
            </Button>
        </template>
    </DataTableKit>

    <CrudDialog
        v-model:open="confirmRunOpen"
        :title="dialog.title"
        :description="dialog.description"
        confirm-label="Run backup"
        :confirm-hidden="runActive || runSucceeded || runFailed"
        :cancel-label="runStatus === 'idle' ? 'Cancel' : 'Close'"
        :loading="runPending"
        @confirm="run"
    >
        <div class="flex flex-col gap-2">
            <p
                v-if="dialog.body"
                :role="runActive || runSucceeded ? 'status' : undefined"
                class="text-surface-600 dark:text-surface-300 text-sm"
            >
                {{ dialog.body }}
            </p>
            <p v-if="runError" role="alert" class="text-destructive text-sm font-medium">
                {{ runError }}
            </p>
        </div>
    </CrudDialog>
</template>
