<script setup lang="ts">
/**
 * The month grid for the pipeline section. The page owns the visible range and
 * the event query; FullCalendar owns its view state and reports range changes.
 * Events come from the slim projection, so no notes or contacts reach the grid.
 */
import { computed } from 'vue';
import { LoaderCircle } from '@lucide/vue';
import FullCalendar, {
    type CalendarOptions,
    type DateClickInfo,
    type DatesSetInfo,
    type EventClickInfo,
} from '@fullcalendar/vue3';
import dayGridPlugin from '@fullcalendar/vue3/daygrid';
import interactionPlugin from '@fullcalendar/vue3/interaction';
import formaTheme from '@fullcalendar/vue3/themes/forma';
import { todayIso, toIsoDate } from '@/lib/date';
import type { CalendarEvent } from '@/Modules/LeadAppointment/composables/useCalendarEvents';
import { toCalendarEvent } from './calendarEvents';

import '@fullcalendar/vue3/skeleton.css';
import '@fullcalendar/vue3/themes/forma/theme.css';
import '@fullcalendar/vue3/themes/forma/palettes/blue.css';
import './calendar-palette.css';

const {
    events,
    colorScheme,
    isFetching = false,
    canSchedule = false,
    timezone = undefined,
} = defineProps<{
    events: CalendarEvent[];
    colorScheme: 'light' | 'dark';
    /** True while the visible range is being fetched. */
    isFetching?: boolean;
    /** A day click may schedule a visit. */
    canSchedule?: boolean;
    /** The company zone that decides which day is "today" for a booking. */
    timezone?: string;
}>();

const emit = defineEmits<{
    select: [uuid: string];
    dateClick: [date: string];
    /** The visible grid as inclusive ISO dates. */
    rangeChange: [from: string, to: string];
}>();

// Stable identities: the connector re-applies any option whose value changes.
const PLUGINS = [dayGridPlugin, interactionPlugin, formaTheme];
const TOOLBAR = { start: 'prev,next today', center: 'title', end: '' };

const calendarEvents = computed(() => events.map(toCalendarEvent));

const onEventClick = (info: EventClickInfo): void => {
    info.jsEvent.preventDefault();
    emit('select', info.event.id);
};

// Always bound: the connector only watches the option keys it saw first.
const onDateClick = (info: DateClickInfo): void => {
    const date = toIsoDate(info.date);

    // A day before today cannot hold a visit; the server refuses it too.
    if (canSchedule && date >= todayIso(timezone)) {
        emit('dateClick', date);
    }
};

const onDatesSet = (info: DatesSetInfo): void => {
    // FullCalendar's end is exclusive; the API expects an inclusive date.
    emit(
        'rangeChange',
        toIsoDate(info.start),
        toIsoDate(new Date(info.end.getTime() - 86_400_000)),
    );
};

const options = computed<CalendarOptions>(() => ({
    plugins: PLUGINS,
    initialView: 'dayGridMonth',
    colorScheme,
    headerToolbar: TOOLBAR,
    height: 'auto',
    dayMaxEvents: 3,
    firstDay: 0,
    // Events are focusable and open with Enter, not only with a pointer.
    eventInteractive: true,
    // Past days stay visible with their events but read as not bookable.
    dayCellClass: (info) => (info.isPast ? 'aq-cal-past' : ''),
    events: calendarEvents.value,
    datesSet: onDatesSet,
    eventClick: onEventClick,
    dateClick: onDateClick,
}));
</script>

<template>
    <div class="relative">
        <p class="text-surface-500 dark:text-surface-300 px-4.5 pt-3 text-xs">
            Times are shown in each appointment's local time. Completed and cancelled visits carry
            their state on the event.
        </p>

        <FullCalendar :options="options" />

        <span role="status" class="pointer-events-none absolute top-3 right-3">
            <span
                v-if="isFetching"
                class="bg-surface-0/90 text-surface-600 dark:bg-surface-800/90 dark:text-surface-200 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium shadow-sm"
            >
                <LoaderCircle
                    class="size-3 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                />
                Loading
            </span>
        </span>
    </div>
</template>
