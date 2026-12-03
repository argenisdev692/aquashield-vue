<script setup lang="ts">
/**
 * One resolved month from the server feed. A cell is a button only when the
 * viewer can change that day. Its accessible name carries the date, state and
 * reason, because colour alone is not a signal.
 */
import { computed } from 'vue';
import { CalendarCheck2, CalendarX2 } from '@lucide/vue';
import { Tag } from '@/Components/ui/tag';
import { formatWindows, type AvailabilityDay } from '@/lib/availability';
import { cn } from '@/lib/utils';
import { WEEKDAYS, buildWeeks, sourceLabel, spokenDate } from './calendarMonth';

const { days, today, canEditDay } = defineProps<{
    days: readonly AvailabilityDay[];
    today: string;
    canEditDay: (day: AvailabilityDay) => boolean;
}>();

const emit = defineEmits<{ selectDate: [date: string] }>();

const weeks = computed(() => buildWeeks(days));

const detail = (day: AvailabilityDay): string =>
    day.is_open ? formatWindows(day.windows) : (day.reason ?? sourceLabel(day.source));

const label = (day: AvailabilityDay): string => {
    const hours = day.windows.length > 0 ? ` ${formatWindows(day.windows)}` : '';
    const reason = day.reason === null ? '' : ` — ${day.reason}`;
    const state = day.is_open ? `Open${hours}` : `Closed${reason}`;

    return `${spokenDate(day.date)} — ${state}. Add or change this day.`;
};

const cardClass = (day: AvailabilityDay): string =>
    cn(
        'flex h-full min-h-20 w-full flex-col gap-1 rounded-lg border p-2 text-left transition-colors duration-150 motion-reduce:transition-none',
        day.is_open ? 'border-aq-success/30 bg-aq-success/5' : 'border-aq-danger/25 bg-aq-danger/5',
        canEditDay(day) &&
            'hover:border-aq-accent/60 hover:bg-surface-50 focus-visible:outline-aq-focus dark:hover:bg-surface-800 focus-visible:outline-2 focus-visible:outline-offset-2',
        day.date === today && 'ring-aq-accent ring-1',
    );
</script>

<template>
    <p
        v-if="weeks.length === 0"
        class="border-surface-200 text-surface-500 dark:border-surface-800 dark:text-surface-300 rounded-lg border px-4 py-10 text-center text-sm"
    >
        No days in this window.
    </p>
    <div v-else class="min-w-0 overflow-x-auto">
        <table class="w-full min-w-[44rem] border-separate border-spacing-1">
            <caption class="sr-only">
                Company availability for the selected month. Open and closed days, with the reason
                and the weekly or exception source.
            </caption>
            <thead>
                <tr>
                    <th
                        v-for="weekday in WEEKDAYS"
                        :key="weekday"
                        scope="col"
                        class="text-surface-500 dark:text-surface-300 px-1 pb-1 text-left text-xs font-semibold"
                    >
                        {{ weekday }}
                    </th>
                </tr>
            </thead>
            <tbody>
                <tr v-for="(week, row) in weeks" :key="row">
                    <td v-for="(day, cell) in week" :key="cell" class="p-0 align-top">
                        <div
                            v-if="day === null"
                            class="border-surface-200 dark:border-surface-800 min-h-20 rounded-lg border border-dashed"
                        />
                        <component
                            :is="canEditDay(day) ? 'button' : 'div'"
                            v-else
                            :type="canEditDay(day) ? 'button' : undefined"
                            :aria-label="canEditDay(day) ? label(day) : undefined"
                            :aria-current="day.date === today ? 'date' : undefined"
                            :data-date="day.date"
                            :class="cardClass(day)"
                            @click="canEditDay(day) && emit('selectDate', day.date)"
                        >
                            <span v-if="!canEditDay(day)" class="sr-only">
                                {{ spokenDate(day.date) }} —
                            </span>
                            <span class="flex items-center justify-between gap-1">
                                <span
                                    class="text-surface-900 dark:text-surface-0 text-sm font-semibold tabular-nums"
                                >
                                    {{ Number(day.date.slice(8, 10)) }}
                                </span>
                                <CalendarCheck2
                                    v-if="day.is_open"
                                    class="text-aq-success size-3.5"
                                    aria-hidden="true"
                                />
                                <CalendarX2
                                    v-else
                                    class="text-aq-danger size-3.5"
                                    aria-hidden="true"
                                />
                            </span>
                            <Tag :variant="day.is_open ? 'success' : 'destructive'">
                                {{ day.is_open ? 'Open' : 'Closed' }}
                            </Tag>
                            <span
                                class="text-surface-600 dark:text-surface-300 line-clamp-2 text-xs leading-tight"
                            >
                                {{ detail(day) }}
                            </span>
                        </component>
                    </td>
                </tr>
            </tbody>
        </table>
    </div>
</template>
