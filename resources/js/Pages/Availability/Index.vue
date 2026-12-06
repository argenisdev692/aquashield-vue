<script setup lang="ts">
/**
 * The company calendar, the weekly hours and the day exceptions. The table is a
 * page visit with the URL as its state; the month grid is a client-owned panel
 * because it outlives a table visit and refreshes when a rule changes.
 */
import { useStableRowActions } from '@/lib/row-actions';
import { userMessage } from '@/lib/http';
import { computed, shallowRef } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import {
    CalendarOff,
    CalendarPlus,
    ChevronLeft,
    ChevronRight,
    LoaderCircle,
    Pencil,
    RefreshCw,
    RotateCcw,
    Trash2,
} from '@lucide/vue';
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
import type { AvailabilityDay } from '@/lib/availability';
import type { CrudFilterDef } from '@/lib/crud-filters';
import { useBulkActions, useCrudTable } from '@/lib/crud-table';
import type { SimpleColumn } from '@/lib/data-table';
import { formatIsoDate } from '@/lib/date';
import { writeFailureHandlers } from '@/lib/inertia-errors';
import { tableErrorFrom } from '@/lib/table';
import { reloadCurrentPage } from '@/lib/visits';
import { useAvailabilityMutations } from '@/Modules/LeadAppointment/composables/useAvailabilityMutations';
import { useLeadAppointmentInvalidator } from '@/Modules/LeadAppointment/composables/useLeadAppointmentInvalidator';
import AvailabilityCalendarPanel from './components/AvailabilityCalendarPanel.vue';
import BulkClosureDialog from './components/BulkClosureDialog.vue';
import { monthBounds, monthLabel, shiftMonth } from './components/calendarMonth';
import RulesPanel from './components/RulesPanel.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

type ExceptionRow = Modules.LeadAppointment.Application.Dtos.AvailabilityExceptionData;
type Rule = Modules.LeadAppointment.Application.Dtos.AvailabilityRuleData;
type Option = Shared.Application.DTOs.SelectOptionData;

const {
    rows,
    total,
    rules,
    trashedRules,
    trashedRulesLimited,
    options,
    calendar,
    canCreate,
    canUpdate,
    canDelete,
    canRestore,
    canExport,
    canBulkDelete,
    canBulkRestore,
    canViewCalendar,
    canCreateRule,
    canUpdateRule,
    canDeleteRule,
    canRestoreRule,
    errors = undefined,
} = defineProps<{
    rows: ExceptionRow[];
    total: number;
    rules: Rule[];
    trashedRules: Rule[];
    trashedRulesLimited: boolean;
    options: { availability: Option[]; sources: Option[]; recordStates: Option[] };
    calendar: { from: string; to: string; today: string; timezone: string; maxDays: number };
    canCreate: boolean;
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
    canExport: boolean;
    canBulkDelete: boolean;
    canBulkRestore: boolean;
    canViewCalendar: boolean;
    canCreateRule: boolean;
    canUpdateRule: boolean;
    canDeleteRule: boolean;
    canRestoreRule: boolean;
    errors?: Record<string, string>;
}>();

const dayLabel = (date: string): string =>
    formatIsoDate(date, 'en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });

const columns: SimpleColumn<ExceptionRow>[] = [
    {
        accessorKey: 'date',
        header: 'Day',
        sortKey: 'date',
        hidable: false,
        className: 'whitespace-nowrap',
    },
    {
        accessorKey: 'is_available',
        header: 'State',
        sortable: false,
        className: 'whitespace-nowrap',
    },
    {
        accessorKey: 'start_time',
        header: 'Window',
        sortable: false,
        className: 'whitespace-nowrap tabular-nums text-surface-600 dark:text-surface-300',
        hideBelow: 'sm',
    },
    { accessorKey: 'reason', header: 'Reason', sortable: false, className: 'max-w-[280px]' },
    {
        accessorKey: 'source',
        header: 'Source',
        sortable: false,
        className: 'whitespace-nowrap',
        hideBelow: 'md',
    },
];

const filters = computed<CrudFilterDef[]>(() => [
    {
        key: 'availability',
        label: 'State',
        type: 'select',
        placeholder: 'Open or closed',
        options: options.availability,
    },
    {
        key: 'source',
        label: 'Source',
        type: 'select',
        placeholder: 'Any source',
        options: options.sources,
    },
    {
        key: 'record_state',
        label: 'Records',
        type: 'select',
        placeholder: 'Active',
        options: options.recordStates,
    },
    { key: 'date', label: 'Day', type: 'date-range' },
]);

const invalidate = useLeadAppointmentInvalidator();
const {
    state,
    pending,
    error,
    activeFilterCount,
    hasActiveFilters,
    setFilters,
    reset,
    exportUrl,
    kitProps,
} = useCrudTable({ endpoint: '/availability', defaults: { sort: { field: 'date', order: 1 } } });

const {
    processing,
    error: bulkError,
    deleteRows,
    restoreRows,
} = useBulkActions({
    deleteUrl: canBulkDelete ? '/availability-exceptions/bulk-delete' : undefined,
    restoreUrl: canBulkRestore ? '/availability-exceptions/bulk-restore' : undefined,
    onSettled: invalidate,
});

/* A JSON write is not a visit, so the page reloads the props it changed. */
const refresh = (): void => {
    invalidate();
    reloadCurrentPage({
        only: ['rows', 'total', 'currentPage', 'perPage', 'rules', 'trashedRules'],
    });
};

const month = shallowRef(calendar.from);
const bounds = computed(() => monthBounds(month.value));

/*
 * A create-only editor must not open a day that already has an exception. A day
 * that is over cannot get a new closure, but its existing exception stays
 * editable for those who may update it.
 */
const canEditDay = (day: AvailabilityDay): boolean => {
    const hasException = day.source === 'company_exception';
    const upcoming = day.date >= calendar.today;

    return canUpdate ? upcoming || hasException : canCreate && upcoming && !hasException;
};

const calendarHint = computed(() => {
    if (canCreate && canUpdate) {
        return 'Select a day to block it or to open an extra window. A day that already has an exception opens its edit form.';
    }

    return canCreate
        ? 'Select a day to block it or to open an extra window.'
        : 'Select a day to change its exception. A day that follows the weekly hours needs the create permission.';
});

const selectDate = (date: string): void => {
    router.visit(`/availability/create?date=${encodeURIComponent(date)}`);
};

const { syncHolidays, isSyncing } = useAvailabilityMutations();
const syncMessage = shallowRef<string | null>(null);
const syncError = shallowRef<string | null>(null);

const describeSync = (
    result: Modules.LeadAppointment.Application.Dtos.HolidayResyncResultData,
): string => {
    if (result.created === 0) {
        return 'The federal calendar is already up to date for the current and next year.';
    }

    const days = result.created === 1 ? '1 holiday day' : `${result.created} holiday days`;
    const rowsReplaced = result.purged === 1 ? '1 previous row' : `${result.purged} previous rows`;
    const replaced = result.purged === 0 ? '' : `, replacing ${rowsReplaced}`;

    return `${days} written for the current and next year${replaced}.`;
};

const runHolidaySync = async (): Promise<void> => {
    syncMessage.value = null;
    syncError.value = null;

    try {
        syncMessage.value = describeSync(await syncHolidays());
        refresh();
    } catch (cause) {
        syncError.value = userMessage(
            cause,
            'The holiday calendar could not be synced. Try again.',
        );
    }
};

const closureOpen = shallowRef(false);
const pendingDelete = shallowRef<ExceptionRow | null>(null);
const deleting = shallowRef(false);
const deleteError = shallowRef<string | null>(null);
const restoring = shallowRef(false);
const restoreError = shallowRef<string | null>(null);

const restore = (row: ExceptionRow): void => {
    if (restoring.value) {
        return;
    }

    restoring.value = true;
    restoreError.value = null;
    router.patch(
        `/availability/${row.uuid}/restore`,
        {},
        {
            preserveScroll: true,
            ...writeFailureHandlers((message) => {
                restoreError.value = message;
            }, 'The day could not be restored. Try again.'),
            onSuccess: invalidate,
            onFinish: () => {
                restoring.value = false;
            },
        },
    );
};

const askDelete = (row: ExceptionRow): void => {
    deleteError.value = null;
    pendingDelete.value = row;
};

const confirmDelete = (): void => {
    const target = pendingDelete.value;

    if (target === null || deleting.value) {
        return;
    }

    deleting.value = true;
    deleteError.value = null;
    router.delete(`/availability/${target.uuid}`, {
        preserveScroll: true,
        ...writeFailureHandlers((message) => {
            deleteError.value = message;
        }, 'The day could not be removed. Try again.'),
        onSuccess: () => {
            pendingDelete.value = null;
            invalidate();
        },
        onFinish: () => {
            deleting.value = false;
        },
    });
};

const actionsFor = (row: ExceptionRow): DataTableRowAction[] => {
    const live = row.deleted_at === null;

    return [
        ...(canUpdate && live
            ? [{ label: 'Edit', icon: Pencil, href: `/availability/${row.uuid}/edit` }]
            : []),
        ...(canRestore && !live
            ? [{ label: 'Restore', icon: RotateCcw, onSelect: () => restore(row) }]
            : []),
        ...(canDelete && live
            ? [{ label: 'Delete', icon: Trash2, destructive: true, onSelect: () => askDelete(row) }]
            : []),
    ];
};

const rowState = (row: ExceptionRow): 'default' | 'deleted' =>
    row.deleted_at !== null ? 'deleted' : 'default';
const selectionLabel = (row: ExceptionRow): string =>
    `${dayLabel(row.date)} (${row.reason ?? 'no reason'})`;
const actionsOf = useStableRowActions(() => rows, actionsFor);
</script>

<template>
    <Head title="Availability" />
    <PageHeader title="Availability" :subtitle="`${total} exceptions match the current view`">
        <template v-if="canCreate" #actions>
            <!-- The route re-checks authority and throttles; this is not the gate. -->
            <Button
                v-if="canDelete"
                variant="outline"
                size="header"
                :disabled="isSyncing || pending"
                @click="runHolidaySync"
            >
                <LoaderCircle
                    v-if="isSyncing"
                    class="size-4 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                />
                <RefreshCw v-else class="size-4" aria-hidden="true" />
                {{ isSyncing ? 'Syncing…' : 'Sync holidays' }}
            </Button>
            <Button variant="outline" size="header" @click="closureOpen = true">
                <CalendarOff class="size-4" aria-hidden="true" />
                Close a range
            </Button>
            <Button as-child size="header">
                <Link href="/availability/create">
                    <CalendarPlus class="size-4" aria-hidden="true" />
                    New exception
                </Link>
            </Button>
        </template>
    </PageHeader>

    <div class="mt-6 flex flex-col gap-6">
        <p class="sr-only" role="status">{{ syncMessage }}</p>
        <p
            v-if="syncMessage !== null"
            aria-hidden="true"
            class="border-aq-success/40 bg-aq-success/5 text-surface-700 dark:text-surface-200 rounded-lg border px-3 py-2 text-sm"
        >
            {{ syncMessage }}
        </p>
        <p
            v-if="syncError !== null"
            role="alert"
            class="border-aq-danger/40 bg-aq-danger/5 text-aq-danger-strong rounded-lg border px-3 py-2 text-sm"
        >
            {{ syncError }}
        </p>

        <section
            aria-labelledby="availability-calendar-heading"
            class="border-surface-200 bg-surface-0 dark:border-surface-800 dark:bg-surface-900 rounded-xl border"
        >
            <div
                class="border-surface-200 dark:border-surface-800 flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3"
            >
                <div>
                    <h2
                        id="availability-calendar-heading"
                        class="text-surface-900 dark:text-surface-0 text-sm font-semibold"
                    >
                        Company calendar
                    </h2>
                    <p class="text-surface-500 dark:text-surface-300 mt-0.5 text-xs">
                        Weekly hours, holidays and closures resolved per day. Times are read in
                        {{ calendar.timezone }}.
                    </p>
                </div>
                <div class="flex flex-wrap items-center gap-2">
                    <Button
                        variant="outline"
                        size="icon-sm"
                        aria-label="Previous month"
                        @click="month = shiftMonth(month, -1)"
                    >
                        <ChevronLeft class="size-4" aria-hidden="true" />
                    </Button>
                    <Button variant="outline" size="sm" @click="month = calendar.from">
                        This month
                    </Button>
                    <Button
                        variant="outline"
                        size="icon-sm"
                        aria-label="Next month"
                        @click="month = shiftMonth(month, 1)"
                    >
                        <ChevronRight class="size-4" aria-hidden="true" />
                    </Button>
                    <span
                        aria-live="polite"
                        class="text-surface-800 dark:text-surface-100 min-w-40 text-right text-sm font-semibold tabular-nums"
                    >
                        {{ monthLabel(month) }}
                    </span>
                </div>
            </div>

            <div class="p-3">
                <AvailabilityCalendarPanel
                    v-if="canViewCalendar"
                    :from="bounds.from"
                    :to="bounds.to"
                    :today="calendar.today"
                    :can-edit-day="canEditDay"
                    @select-date="selectDate"
                />
                <p
                    v-else
                    class="text-surface-500 dark:text-surface-300 px-2 py-8 text-center text-sm"
                >
                    The month grid needs the availability-rule permission. The table below still
                    lists the days you can manage.
                </p>
            </div>

            <p
                v-if="canViewCalendar && (canCreate || canUpdate)"
                class="text-surface-500 dark:text-surface-300 px-4 pb-3 text-xs"
            >
                {{ calendarHint }}
            </p>
        </section>

        <RulesPanel
            v-if="canViewCalendar"
            :rules="rules"
            :trashed-rules="trashedRules"
            :trashed-rules-limited="trashedRulesLimited"
            :can-create="canCreateRule"
            :can-update="canUpdateRule"
            :can-delete="canDeleteRule"
            :can-restore="canRestoreRule"
            @changed="refresh"
        />

        <DataTableKit
            v-bind="kitProps"
            :columns="columns"
            :data="rows"
            :total="total"
            :loading="pending"
            :busy="processing || deleting || restoring"
            :action-error="bulkError ?? restoreError ?? error ?? tableErrorFrom(errors)"
            title="Days that differ from the weekly hours"
            description="Holidays synced from the federal calendar and closures the crew reported."
            search-placeholder="Search the reason…"
            :filter-count="activeFilterCount"
            :has-active-filters="hasActiveFilters"
            :export-formats="canExport ? ['csv', 'xlsx', 'pdf'] : []"
            :export-href="canExport ? exportUrl : undefined"
            :row-state="rowState"
            :selection-label="selectionLabel"
            :can-bulk-delete="canBulkDelete"
            :can-bulk-restore="canBulkRestore"
            empty-title="No availability exceptions"
            empty-description="Holidays appear after a sync; a closure reported by the crew appears here as soon as it is saved."
            @bulk-delete="deleteRows"
            @bulk-restore="restoreRows"
        >
            <template #filters>
                <CrudFilters
                    :defs="filters"
                    :state="state"
                    :disabled="pending"
                    @change="setFilters"
                />
            </template>
            <template #cell-date="{ row }">
                <span
                    class="text-surface-900 dark:text-surface-0 flex items-center gap-2 font-medium whitespace-nowrap"
                >
                    {{ dayLabel(row.date) }}
                    <Tag v-if="row.deleted_at !== null" variant="destructive">Deleted</Tag>
                </span>
            </template>
            <template #cell-is_available="{ row }">
                <Tag :variant="row.is_available ? 'success' : 'destructive'">
                    {{ row.is_available ? 'Open' : 'Closed' }}
                </Tag>
            </template>
            <template #cell-start_time="{ row }">
                {{
                    row.start_time === null || row.end_time === null
                        ? '—'
                        : `${row.start_time}–${row.end_time}`
                }}
            </template>
            <template #cell-reason="{ row }">
                <span class="text-surface-600 dark:text-surface-300 block truncate">
                    {{ row.reason || '—' }}
                </span>
            </template>
            <template #cell-source="{ row }">
                <Tag :variant="row.source === 'holiday' ? 'default' : 'outline'">
                    {{ row.source === 'holiday' ? 'Holiday' : 'Manual' }}
                </Tag>
            </template>
            <template #rowActions="{ row }">
                <DataTableRowActions
                    :label="`Actions for ${dayLabel(row.date)}`"
                    :actions="actionsOf(row)"
                />
            </template>
            <template v-if="hasActiveFilters" #emptyAction>
                <Button variant="outline" @click="reset">Clear filters</Button>
            </template>
        </DataTableKit>
    </div>

    <BulkClosureDialog
        v-if="closureOpen"
        :max-days="calendar.maxDays"
        :timezone="calendar.timezone"
        @close="closureOpen = false"
        @created="refresh"
    />

    <CrudDialog
        :open="pendingDelete !== null"
        title="Delete this availability exception?"
        :description="
            pendingDelete === null
                ? undefined
                : `${dayLabel(pendingDelete.date)} returns to the weekly hours (or to closed when there are none).`
        "
        confirm-label="Delete exception"
        confirm-variant="destructive"
        :loading="deleting"
        :error="deleteError"
        @update:open="(next) => !next && (pendingDelete = null)"
        @confirm="confirmDelete"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">
            Appointments already booked on that day are not cancelled. The row can be restored from
            the trashed view.
        </p>
    </CrudDialog>
</template>
