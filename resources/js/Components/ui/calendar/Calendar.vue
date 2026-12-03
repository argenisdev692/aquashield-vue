<script setup lang="ts">
/**
 * Single-date month grid on Reka UI's Calendar. Values are timezone-free
 * `CalendarDate`s, so a date cannot shift a day across the UTC boundary.
 */
import { computed, shallowRef, watch } from 'vue';
import {
    CalendarCell,
    CalendarCellTrigger,
    CalendarGrid,
    CalendarGridBody,
    CalendarGridHead,
    CalendarGridRow,
    CalendarHeadCell,
    CalendarHeader,
    CalendarHeading,
    CalendarNext,
    CalendarPrev,
    CalendarRoot,
    type DateValue,
} from 'reka-ui';
import { getLocalTimeZone, today } from '@internationalized/date';
import { ChevronLeft, ChevronRight } from '@lucide/vue';
import { buttonVariants } from '@/Components/ui/button';

const {
    modelValue = undefined,
    minValue = undefined,
    maxValue = undefined,
    locale = 'en-US',
    yearRange = undefined,
    label = 'Calendar',
} = defineProps<{
    modelValue?: DateValue;
    minValue?: DateValue;
    maxValue?: DateValue;
    locale?: string;
    /** Switches the caption to month and year selects (a date of birth). */
    yearRange?: [number, number];
    label?: string;
}>();

const emit = defineEmits<{ 'update:modelValue': [value: DateValue | undefined] }>();

const placeholder = shallowRef<DateValue>(modelValue ?? today(getLocalTimeZone()));

watch(
    () => modelValue,
    (value) => {
        if (value) {
            placeholder.value = value;
        }
    },
);

const months = computed(() => {
    const format = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' });

    return Array.from({ length: 12 }, (_, index) => ({
        value: index + 1,
        label: format.format(new Date(Date.UTC(2001, index, 1))),
    }));
});

const years = computed(() => {
    if (!yearRange) {
        return [];
    }

    const [from, to] = yearRange;

    return Array.from({ length: to - from + 1 }, (_, index) => from + index);
});

const setPart = (part: 'month' | 'year', event: Event): void => {
    placeholder.value = placeholder.value.set({
        [part]: Number((event.target as HTMLSelectElement).value),
    });
};

const navClass = buttonVariants({ variant: 'ghost', size: 'icon-sm' });
</script>

<template>
    <CalendarRoot
        v-slot="{ weekDays, grid }"
        v-model:placeholder="placeholder"
        data-slot="calendar"
        class="bg-surface-0 dark:bg-surface-900 w-fit p-2"
        :model-value="modelValue"
        :min-value="minValue"
        :max-value="maxValue"
        :locale="locale"
        :calendar-label="label"
        weekday-format="short"
        initial-focus
        @update:model-value="emit('update:modelValue', $event as DateValue | undefined)"
    >
        <CalendarHeader class="flex items-center justify-between gap-1">
            <CalendarPrev :class="navClass" aria-label="Previous month">
                <ChevronLeft class="size-4" aria-hidden="true" />
            </CalendarPrev>
            <div v-if="yearRange" class="flex gap-1.5 text-sm font-medium">
                <select
                    aria-label="Month"
                    class="bg-surface-0 dark:bg-surface-900 rounded-md px-1"
                    :value="placeholder.month"
                    @change="setPart('month', $event)"
                >
                    <option v-for="month in months" :key="month.value" :value="month.value">
                        {{ month.label }}
                    </option>
                </select>
                <select
                    aria-label="Year"
                    class="bg-surface-0 dark:bg-surface-900 rounded-md px-1"
                    :value="placeholder.year"
                    @change="setPart('year', $event)"
                >
                    <option v-for="year in years" :key="year" :value="year">{{ year }}</option>
                </select>
            </div>
            <CalendarHeading v-else class="text-sm font-medium" />
            <CalendarNext :class="navClass" aria-label="Next month">
                <ChevronRight class="size-4" aria-hidden="true" />
            </CalendarNext>
        </CalendarHeader>

        <CalendarGrid v-for="month in grid" :key="month.value.toString()" class="mt-3 w-full">
            <CalendarGridHead>
                <CalendarGridRow class="flex">
                    <CalendarHeadCell
                        v-for="day in weekDays"
                        :key="day"
                        class="text-surface-500 dark:text-surface-300 w-8 text-[0.8rem] font-normal"
                    >
                        {{ day }}
                    </CalendarHeadCell>
                </CalendarGridRow>
            </CalendarGridHead>
            <CalendarGridBody>
                <CalendarGridRow v-for="(week, index) in month.rows" :key="index" class="mt-1 flex">
                    <CalendarCell v-for="date in week" :key="date.toString()" :date="date">
                        <CalendarCellTrigger
                            :day="date"
                            :month="month.value"
                            class="hover:bg-surface-100 focus-visible:ring-aq-accent/50 data-[selected]:bg-aq-accent data-[selected]:text-aq-void data-[today]:bg-surface-100 data-[outside-view]:text-surface-500 dark:hover:bg-surface-800 dark:data-[today]:bg-surface-800 data-[selected]:data-[today]:bg-aq-accent flex size-8 cursor-pointer items-center justify-center rounded-md text-sm outline-none transition-colors focus-visible:ring-3 data-[disabled]:pointer-events-none data-[disabled]:opacity-50"
                        />
                    </CalendarCell>
                </CalendarGridRow>
            </CalendarGridBody>
        </CalendarGrid>
    </CalendarRoot>
</template>
