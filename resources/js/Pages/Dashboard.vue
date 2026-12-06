<script setup lang="ts">
/**
 * The operations view: four period metrics, then the pipeline as board, table
 * or calendar. Columns and stats are server props; the calendar fetches the
 * visible month. Period and scope filters live in the URL.
 *
 * Each view mounts the first time it is opened and is then only hidden, so the
 * calendar keeps its month and the table its page. Hidden views fetch nothing.
 */
import { computed, defineAsyncComponent, shallowRef } from 'vue';
import { Head, router, usePage } from '@inertiajs/vue3';
import { KanbanSquare, Plus } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import ChunkLoadError from '@/Components/ChunkLoadError.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Sheet, SheetContent } from '@/Components/ui/sheet';
import type { CrudFilterDef } from '@/lib/crud-filters';
import type { TableFilters, TableState } from '@/lib/table';
import { useTheme } from '@/lib/theme';
import {
    beginTableVisit,
    cancelPendingReload,
    endTableVisit,
    reloadCurrentPage,
} from '@/lib/visits';
import { usePasskeyPrompt } from '@/Modules/Auth/composables/usePasskeyPrompt';
import LeadKanban from '@/Modules/LeadAppointment/components/LeadKanban.vue';
import type { LeadFormOptions } from '@/Modules/LeadAppointment/components/LeadForm.vue';
import { useAppointmentDetail } from '@/Modules/LeadAppointment/composables/useAppointmentDetail';
import {
    useCalendarEvents,
    type CalendarEvent,
    type CalendarRange,
} from '@/Modules/LeadAppointment/composables/useCalendarEvents';
import { useLeadAppointmentInvalidator } from '@/Modules/LeadAppointment/composables/useLeadAppointmentInvalidator';
import AppointmentDetailSheet from './Dashboard/components/AppointmentDetailSheet.vue';
import AqWaveBackground from './Dashboard/components/AqWaveBackground.vue';
import CalendarSkeleton from './Dashboard/components/CalendarSkeleton.vue';
import KpiRow from './Dashboard/components/KpiRow.vue';
import LeadDetailSheet from './Dashboard/components/LeadDetailSheet.vue';
import PasskeyPrompt from './Dashboard/components/PasskeyPrompt.vue';
import PipelineToolbar from './Dashboard/components/PipelineToolbar.vue';
import TablePanelSkeleton from './Dashboard/components/TablePanelSkeleton.vue';
import WidgetBoundary from './Dashboard/components/WidgetBoundary.vue';
import type { DashboardView, LeadCard, Option, ScheduleLead } from './Dashboard/types';
import { useDashboardScope } from './Dashboard/useDashboardScope';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const BoardCalendar = defineAsyncComponent({
    loader: () => import('./Dashboard/BoardCalendar.vue'),
    loadingComponent: CalendarSkeleton,
    errorComponent: ChunkLoadError,
    delay: 0,
});
const LeadsPanel = defineAsyncComponent({
    loader: () => import('./Dashboard/components/LeadsPanel.vue'),
    loadingComponent: TablePanelSkeleton,
    errorComponent: ChunkLoadError,
    delay: 0,
});
const LeadCreateDialog = defineAsyncComponent({
    loader: () => import('./Dashboard/components/LeadCreateDialog.vue'),
    errorComponent: ChunkLoadError,
});
const ScheduleAppointmentDialog = defineAsyncComponent({
    loader: () => import('@/Modules/LeadAppointment/components/ScheduleAppointmentDialog.vue'),
    errorComponent: ChunkLoadError,
});

const props = defineProps<{
    columns: Modules.LeadAppointment.Application.Dtos.LeadBoardColumnData[];
    transitions: Record<string, string[]>;
    stats: Modules.LeadAppointment.Application.Dtos.DashboardStatsData;
    canCreate: boolean;
    canUpdate: boolean;
    canViewLeads: boolean;
    canScheduleAppointment: boolean;
    canViewCalendar: boolean;
    canViewAppointment: boolean;
    canViewLead: boolean;
    options: { kinds: Option[]; regions: Option[]; statuses: Option[]; sources: Option[] };
    leadOptions: LeadFormOptions;
    googleMapsApiKey: string;
    defaultDuration: number;
    defaultTimezone: string;
    /** Selected period, echoed from the URL (`range` query key). */
    range: string;
    rangeOptions: Option[];
    /** The period's inclusive bounds (company timezone, YYYY-MM-DD). */
    rangeFrom: string;
    rangeTo: string;
    passkeyPrompt?: boolean | null;
    errors?: Record<string, string>;
}>();

const page = usePage();
const { isDark } = useTheme();
const invalidate = useLeadAppointmentInvalidator();
const {
    visible: promptVisible,
    pending: promptPending,
    error: promptError,
    dismiss: dismissPrompt,
} = usePasskeyPrompt();

const initialView: DashboardView = props.canViewLeads ? 'kanban' : 'calendar';
const view = shallowRef<DashboardView>(initialView);
const openedViews = shallowRef<ReadonlySet<DashboardView>>(new Set([initialView]));

const openView = (next: DashboardView): void => {
    view.value = next;

    if (!openedViews.value.has(next)) {
        openedViews.value = new Set(openedViews.value).add(next);
    }
};

/*
 * A scope visit supersedes a background reload of the old scope, and a reload
 * requested during a scope visit waits for it (`lib/visits`). Without this an
 * older response can paint over the newer one.
 */
const {
    filters,
    range: selectedRange,
    pending: scopePending,
    commit,
} = useDashboardScope({
    url: () => page.url,
    range: () => props.range,
    visit: (target, options) => {
        cancelPendingReload('/dashboard');
        beginTableVisit();
        router.visit(target, {
            preserveScroll: true,
            preserveState: true,
            onCancel: options.onCancel,
            onFinish: () => {
                endTableVisit();
                options.onFinish();
            },
        });
    },
});

const reloadPipeline = (): void => reloadCurrentPage({ only: ['columns', 'stats'] });

// A visit would cancel the stage write in flight, so the scope waits for it.
const moving = shallowRef(false);

/*
 * Board, KPIs and calendar share region/source. The table may add a status
 * filter to the URL; it must not leak into KPI drill-downs or stage links.
 */
const boardScope = computed<TableFilters>(() => {
    const scope: TableFilters = {};

    for (const key of ['region', 'source']) {
        const value = filters.value[key];

        if (typeof value === 'string' && value !== '') {
            scope[key] = value;
        }
    }

    return scope;
});

const filterState = computed<TableState>(() => ({
    page: 1,
    perPage: 15,
    search: '',
    sort: null,
    filters: filters.value,
}));

const boardFilterDefs = computed<CrudFilterDef[]>(() => [
    {
        key: 'region',
        label: 'Region',
        type: 'select',
        placeholder: 'Any region',
        options: props.options.regions,
    },
    {
        key: 'source',
        label: 'Source',
        type: 'select',
        placeholder: 'Any source',
        options: props.options.sources,
    },
]);

const calendarRange = shallowRef<CalendarRange | null>(null);
const onRangeChange = (from: string, to: string): void => {
    if (calendarRange.value?.from !== from || calendarRange.value.to !== to) {
        calendarRange.value = { from, to };
    }
};

const {
    events,
    isFetching: calendarFetching,
    isPlaceholderData: calendarStale,
    isError: calendarError,
    retry: retryCalendar,
} = useCalendarEvents(
    calendarRange,
    () => String(boardScope.value.region ?? ''),
    // Only the visible calendar owns a live feed.
    () => props.canViewCalendar && view.value === 'calendar',
);

type Drawer = { kind: 'lead'; lead: LeadCard } | { kind: 'event'; event: CalendarEvent };

// The content outlives `drawerOpen`, so the sheet does not empty while closing.
const drawer = shallowRef<Drawer | null>(null);
const drawerOpen = shallowRef(false);

const openDrawer = (next: Drawer): void => {
    drawer.value = next;
    drawerOpen.value = true;
};

const openAppointment = (uuid: string): void => {
    const event = events.value.find((row) => row.uuid === uuid);

    if (event !== undefined) {
        openDrawer({ kind: 'event', event });
    }
};

const {
    appointment,
    isPending: detailPending,
    isError: detailError,
} = useAppointmentDetail(
    () => (drawer.value?.kind === 'event' ? drawer.value.event.uuid : null),
    () => props.canViewAppointment && drawerOpen.value,
);

const leadCreateOpen = shallowRef(false);
const scheduleOpen = shallowRef(false);
const scheduleDate = shallowRef('');
const scheduleLead = shallowRef<ScheduleLead | null>(null);

const openSchedule = (date: string, lead: ScheduleLead | null): void => {
    drawerOpen.value = false;
    scheduleDate.value = date;
    scheduleLead.value = lead;
    scheduleOpen.value = true;
};

const onScheduled = (): void => {
    invalidate();
    reloadPipeline();
};

const pipelineTotal = computed(() =>
    props.columns.reduce((total, column) => total + column.total, 0),
);
const hasAnyView = computed(() => props.canViewLeads || props.canViewCalendar);
const canScheduleNow = computed(() => props.canScheduleAppointment && !scopePending.value);
</script>

<template>
    <Head title="Dashboard" />
    <!-- The stacking context keeps the wave behind this page's content and above the shell. -->
    <div class="relative isolate">
        <AqWaveBackground />
        <PageHeader title="Dashboard" subtitle="Your lead pipeline and scheduled inspections.">
            <template v-if="canCreate" #actions>
                <Button
                    size="header"
                    class="gap-2"
                    :disabled="scopePending"
                    @click="leadCreateOpen = true"
                >
                    <Plus class="size-4" aria-hidden="true" />
                    New lead
                </Button>
            </template>
        </PageHeader>

        <div class="mt-6 flex flex-col gap-5">
            <PasskeyPrompt
                v-if="passkeyPrompt === true && promptVisible"
                :pending="promptPending"
                :error="promptError"
                @dismiss="dismissPrompt"
            />

            <KpiRow
                :stats="stats"
                :range-from="rangeFrom"
                :range-to="rangeTo"
                :filters="boardScope"
                :can-view-leads="canViewLeads"
                :can-view-calendar="canViewCalendar"
            />

            <section
                id="pipeline"
                aria-label="Lead pipeline and inspection calendar"
                class="scroll-mt-24"
            >
                <PipelineToolbar
                    v-if="hasAnyView"
                    :view="view"
                    :can-view-leads="canViewLeads"
                    :can-view-calendar="canViewCalendar"
                    :pipeline-total="pipelineTotal"
                    :stage-count="columns.length"
                    :range-options="rangeOptions"
                    :range="selectedRange"
                    :filter-defs="boardFilterDefs"
                    :filter-state="filterState"
                    :disabled="scopePending || moving"
                    @view-change="openView"
                    @range-change="commit($event, {})"
                    @filters-change="commit(selectedRange, $event)"
                />

                <div
                    v-if="!hasAnyView || (view === 'kanban' && canViewLeads && pipelineTotal === 0)"
                    class="border-aq-content-line flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-14 text-center"
                >
                    <span
                        class="bg-surface-100 text-surface-500 dark:bg-surface-800 dark:text-surface-300 grid size-11 place-items-center rounded-xl"
                    >
                        <KanbanSquare class="size-5" aria-hidden="true" />
                    </span>
                    <p class="text-surface-900 dark:text-surface-0 mt-3 text-sm font-semibold">
                        {{ hasAnyView ? 'No leads in this period' : 'Pipeline unavailable' }}
                    </p>
                    <p class="text-surface-600 dark:text-surface-300 mt-1 max-w-sm text-sm">
                        <template v-if="!hasAnyView">
                            Your role does not include access to the lead pipeline or the
                            appointment calendar.
                        </template>
                        <template v-else-if="canCreate">
                            Adjust the period or filters, or create a lead to get started.
                        </template>
                        <template v-else>Adjust the period or filters to widen the view.</template>
                    </p>
                </div>

                <div v-if="canViewLeads && pipelineTotal > 0" v-show="view === 'kanban'">
                    <LeadKanban
                        :columns="columns"
                        :transitions="transitions"
                        :can-update="canUpdate"
                        :errors="errors"
                        variant="fit"
                        selectable
                        :scope-filters="boardScope"
                        :range-from="rangeFrom"
                        :range-to="rangeTo"
                        :disabled="scopePending"
                        @moving-change="moving = $event"
                        @select="openDrawer({ kind: 'lead', lead: $event })"
                    />
                </div>

                <div v-if="canViewLeads && openedViews.has('table')" v-show="view === 'table'">
                    <LeadsPanel
                        :options="options"
                        :filters="filters"
                        :range-from="rangeFrom"
                        :range-to="rangeTo"
                        :can-view="canViewLead"
                        :can-update="canUpdate"
                        :enabled="view === 'table'"
                        @filters-change="commit(selectedRange, $event)"
                    />
                </div>

                <div
                    v-if="canViewCalendar && openedViews.has('calendar')"
                    v-show="view === 'calendar'"
                    class="border-aq-content-line bg-aq-card overflow-hidden rounded-xl border"
                >
                    <div
                        v-if="calendarError"
                        role="alert"
                        class="border-aq-danger/40 bg-aq-danger/5 text-aq-danger-strong mx-3 mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm"
                    >
                        <span>The calendar could not be loaded.</span>
                        <Button variant="outline" size="sm" @click="retryCalendar"
                            >Try again</Button
                        >
                    </div>

                    <WidgetBoundary @retry="retryCalendar">
                        <BoardCalendar
                            :events="calendarStale ? [] : events"
                            :is-fetching="calendarFetching"
                            :color-scheme="isDark ? 'dark' : 'light'"
                            :can-schedule="canScheduleNow"
                            :timezone="defaultTimezone"
                            @select="openAppointment"
                            @date-click="openSchedule($event, null)"
                            @range-change="onRangeChange"
                        />
                    </WidgetBoundary>
                </div>
            </section>
        </div>
    </div>

    <Sheet v-model:open="drawerOpen">
        <SheetContent side="right" class="overflow-y-auto sm:max-w-md">
            <LeadDetailSheet
                v-if="drawer?.kind === 'lead'"
                :lead="drawer.lead"
                :can-schedule-appointment="canScheduleNow"
                :can-view-lead="canViewLead"
                @schedule="openSchedule('', $event)"
            />
            <AppointmentDetailSheet
                v-else-if="drawer?.kind === 'event'"
                :event="drawer.event"
                :appointment="appointment"
                :is-pending="detailPending"
                :is-error="detailError"
                :can-view-appointment="canViewAppointment"
                :can-view-lead="canViewLead"
            />
        </SheetContent>
    </Sheet>

    <LeadCreateDialog
        v-if="canCreate && leadCreateOpen"
        v-model:open="leadCreateOpen"
        :options="leadOptions"
        :google-maps-api-key="googleMapsApiKey"
        @created="reloadPipeline"
    />

    <ScheduleAppointmentDialog
        v-if="canScheduleAppointment && scheduleOpen"
        v-model:open="scheduleOpen"
        :options="options"
        :default-duration="defaultDuration"
        :timezone="defaultTimezone"
        :default-date="scheduleDate"
        :lead="scheduleLead"
        @scheduled="onScheduled"
    />
</template>
