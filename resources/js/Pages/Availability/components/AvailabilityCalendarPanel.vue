<script setup lang="ts">
/**
 * The month grid with its own loading and failure states, so a 403 or a 500 on
 * the calendar feed never takes down the table and weekly hours around it.
 */
import { Button } from '@/Components/ui/button';
import { Skeleton } from '@/Components/ui/skeleton';
import type { AvailabilityDay } from '@/lib/availability';
import { useAvailabilityMonth } from '@/Modules/LeadAppointment/composables/useAvailabilityWindow';
import AvailabilityMonthGrid from './AvailabilityMonthGrid.vue';

const { from, to, today, canEditDay } = defineProps<{
    from: string;
    to: string;
    today: string;
    canEditDay: (day: AvailabilityDay) => boolean;
}>();

const emit = defineEmits<{ selectDate: [date: string] }>();

const { days, isPending, isFetching, isError, retry } = useAvailabilityMonth(
    () => from,
    () => to,
);
</script>

<template>
    <div
        v-if="isError"
        role="alert"
        class="border-aq-danger/30 bg-aq-danger/5 flex flex-col items-center gap-3 rounded-lg border px-4 py-10 text-center"
    >
        <p class="text-surface-900 dark:text-surface-0 text-sm font-medium">
            The company calendar could not be loaded.
        </p>
        <p class="text-surface-600 dark:text-surface-300 max-w-md text-xs">
            The weekly hours and the list below still work. Retrying asks the server for this month
            again.
        </p>
        <Button variant="outline" size="sm" @click="retry">Try again</Button>
    </div>

    <!-- Six week rows: a 31-day month that starts on Saturday needs 42 cells. -->
    <div v-else-if="isPending" class="grid grid-cols-7 gap-1" aria-hidden="true">
        <Skeleton v-for="cell in 42" :key="cell" class="h-20 rounded-lg" />
    </div>

    <div
        v-else
        :aria-busy="isFetching"
        class="transition-opacity duration-150 motion-reduce:transition-none"
        :class="isFetching && 'opacity-70'"
    >
        <AvailabilityMonthGrid
            :days="days"
            :today="today"
            :can-edit-day="canEditDay"
            @select-date="emit('selectDate', $event)"
        />
    </div>
</template>
