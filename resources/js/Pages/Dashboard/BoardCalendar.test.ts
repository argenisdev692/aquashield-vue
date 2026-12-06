// @vitest-environment jsdom
import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent } from 'vue';

/*
 * FullCalendar needs layout the test environment does not have. The stub keeps
 * the `options` object the page hands to it, so a test can call the handler a
 * real day click would reach.
 */
const calendar = vi.hoisted(() => ({
    options: null as null | {
        dateClick: (info: { date: Date }) => void;
        dayCellClass: (info: { isPast: boolean }) => string;
    },
}));

vi.mock('@fullcalendar/vue3', async () => ({
    default: defineComponent({
        props: { options: { type: Object, required: true } },
        setup(props) {
            calendar.options = props.options as NonNullable<typeof calendar.options>;

            return () => null;
        },
    }),
}));
vi.mock('@fullcalendar/vue3/daygrid', () => ({ default: {} }));
vi.mock('@fullcalendar/vue3/interaction', () => ({ default: {} }));
vi.mock('@fullcalendar/vue3/themes/forma', () => ({ default: {} }));

import BoardCalendar from './BoardCalendar.vue';

enableAutoUnmount(afterEach);

const mountCalendar = (props: { canSchedule: boolean }) =>
    mount(BoardCalendar, {
        props: {
            events: [],
            colorScheme: 'light',
            timezone: 'America/Chicago',
            ...props,
        },
    });

const click = (year: number, month: number, day: number): void =>
    calendar.options?.dateClick({ date: new Date(year, month - 1, day, 12) });

describe('BoardCalendar day click', () => {
    beforeEach(() => {
        // 10:00 on 2026-12-10 in Chicago.
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-12-10T16:00:00Z'));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('emits the day when it is today or later', () => {
        const wrapper = mountCalendar({ canSchedule: true });

        click(2026, 12, 10);
        click(2026, 12, 11);

        expect(wrapper.emitted('dateClick')).toEqual([['2026-12-10'], ['2026-12-11']]);
    });

    it('does not emit a day before today', () => {
        const wrapper = mountCalendar({ canSchedule: true });

        click(2026, 12, 9);

        expect(wrapper.emitted('dateClick')).toBeUndefined();
    });

    it('does not emit when the viewer cannot schedule', () => {
        const wrapper = mountCalendar({ canSchedule: false });

        click(2026, 12, 11);

        expect(wrapper.emitted('dateClick')).toBeUndefined();
    });

    it('marks past cells so they do not read as bookable', () => {
        mountCalendar({ canSchedule: true });

        expect(calendar.options?.dayCellClass({ isPast: true })).toBe('aq-cal-past');
        expect(calendar.options?.dayCellClass({ isPast: false })).toBe('');
    });
});
