<script setup lang="ts">
/**
 * The operator's day check inside the appointment form, over a bounded 15-day
 * window that may cross a month boundary. A courtesy, not a control: scheduling
 * re-checks the window, the past-date rule and the daily cap on the server.
 */
import { computed } from 'vue';
import { usePage } from '@inertiajs/vue3';
import { CalendarCheck2, CalendarX2 } from '@lucide/vue';
import { Skeleton } from '@/Components/ui/skeleton';
import { formatWindows } from '@/lib/availability';
import { formatIsoDate, isIsoDate, parseIsoDate, toIsoDate } from '@/lib/date';
import { useAvailabilityWindow } from '../composables/useAvailabilityWindow';

const { date, region } = defineProps<{ date: string; region: string | null }>();
const emit = defineEmits<{ pickDate: [date: string] }>();

/* Typed against the generated union, so renaming the permission fails the type check. */
const VIEW_ANY_AVAILABILITY_RULE: Shared.Domain.Enums.Permission = 'VIEW_ANY_AVAILABILITY_RULE';
const LOOKAHEAD_DAYS = 14;

const page = usePage();
const canView = computed(() => page.props.authPermissions.includes(VIEW_ANY_AVAILABILITY_RULE));
const validDate = computed(() => isIsoDate(date));
const windowEnd = computed(() => {
    const parsed = parseIsoDate(date);

    return parsed === undefined
        ? ''
        : toIsoDate(
              new Date(
                  parsed.getFullYear(),
                  parsed.getMonth(),
                  parsed.getDate() + LOOKAHEAD_DAYS,
                  12,
              ),
          );
});

const { days, isPending, isError } = useAvailabilityWindow(
    () => date,
    windowEnd,
    () => region,
    () => canView.value && validDate.value,
);

const selected = computed(() => days.value.find((day) => day.date === date) ?? null);
const nextOpen = computed(() =>
    days.value.filter((day) => day.is_open && day.date > date).slice(0, 3),
);

const shortDay = (value: string): string =>
    formatIsoDate(value, 'en-US', { weekday: 'short', month: 'short', day: 'numeric' });
</script>

<template>
    <!-- The live region stays mounted: text inserted together with it is not announced. -->
    <div v-if="canView" aria-live="polite">
        <template v-if="validDate">
            <Skeleton v-if="isPending" class="h-9 w-full rounded-lg" />
            <p v-else-if="isError" class="text-surface-500 dark:text-surface-300 text-xs">
                The company calendar could not be loaded, so this day is unchecked here.
            </p>
            <p
                v-else-if="selected?.is_open"
                class="border-aq-success/30 bg-aq-success/5 text-surface-700 dark:text-surface-200 flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs"
            >
                <CalendarCheck2 class="text-aq-success size-3.5 shrink-0" aria-hidden="true" />
                <span>
                    Open {{ formatWindows(selected.windows)
                    }}{{ selected.reason === null ? '' : ` · ${selected.reason}` }}
                </span>
            </p>
            <div
                v-else-if="selected"
                class="border-aq-danger/30 bg-aq-danger/5 rounded-lg border px-3 py-2 text-xs"
            >
                <p class="text-aq-danger-strong flex items-center gap-1.5 font-medium">
                    <CalendarX2 class="size-3.5 shrink-0" aria-hidden="true" />
                    <span>
                        Closed{{ selected.reason === null ? '' : ` — ${selected.reason}` }}
                    </span>
                </p>
                <div v-if="nextOpen.length > 0" class="mt-1.5 flex flex-wrap items-center gap-1.5">
                    <span class="text-surface-600 dark:text-surface-300">Next open:</span>
                    <button
                        v-for="day in nextOpen"
                        :key="day.date"
                        type="button"
                        class="border-surface-300 text-surface-800 hover:border-aq-accent hover:text-aq-accent-text focus-visible:outline-aq-focus dark:border-surface-600 dark:text-surface-100 rounded-full border px-2 py-1 font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                        @click="emit('pickDate', day.date)"
                    >
                        {{ shortDay(day.date) }}
                    </button>
                </div>
            </div>
        </template>
    </div>
</template>
