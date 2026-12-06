import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    createAppointmentFormSchema,
    createRescheduleSchema,
    slotErrorOnTime,
    type AppointmentFormValues,
} from './appointment';

/** 10:00 on 2026-12-10 in Chicago (UTC-6), 11:00 in New York (UTC-5). */
const NOW = new Date('2026-12-10T16:00:00Z');

const booking: AppointmentFormValues = {
    lead_uuid: '0198f000-0000-7000-8000-000000000000',
    kind: 'inspection',
    date: '2026-12-11',
    time: '09:00',
    duration_minutes: 60,
    region: '',
    is_emergency: false,
    notes: '',
};

const issuesAt = (
    result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } },
    field: string,
): string[] =>
    (result.error?.issues ?? [])
        .filter((issue) => issue.path[0] === field)
        .map((issue) => issue.message);

describe('appointment schema: past slots', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(NOW);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    const schema = createAppointmentFormSchema(() => 'America/Chicago');

    it('accepts a later day', () => {
        expect(schema.safeParse(booking).success).toBe(true);
    });

    it('rejects a day before today on the date field only', () => {
        const result = schema.safeParse({ ...booking, date: '2026-12-09' });

        expect(result.success).toBe(false);
        expect(issuesAt(result, 'date')).toEqual(['Choose today or a later date']);
        expect(issuesAt(result, 'time')).toEqual([]);
    });

    it('rejects an earlier time today on the time field', () => {
        const result = schema.safeParse({ ...booking, date: '2026-12-10', time: '09:00' });

        expect(issuesAt(result, 'time')).toEqual(['Choose a time that has not passed']);
        expect(issuesAt(result, 'date')).toEqual([]);
    });

    it('rejects the current minute: the server compares the exact instant', () => {
        const result = schema.safeParse({ ...booking, date: '2026-12-10', time: '10:00' });

        expect(issuesAt(result, 'time')).toEqual(['Choose a time that has not passed']);
    });

    it('accepts a later time today', () => {
        expect(schema.safeParse({ ...booking, date: '2026-12-10', time: '10:15' }).success).toBe(
            true,
        );
    });

    it('reads the lead region zone before the fallback zone', () => {
        // 10:30 today is still ahead in Chicago but already past in New York (11:00).
        const slot = { ...booking, date: '2026-12-10', time: '10:30' };

        expect(schema.safeParse({ ...slot, region: 'dallas' }).success).toBe(true);
        expect(issuesAt(schema.safeParse({ ...slot, region: 'florida' }), 'time')).toEqual([
            'Choose a time that has not passed',
        ]);
    });

    it('leaves a malformed date to the format rule', () => {
        const result = schema.safeParse({ ...booking, date: '' });

        expect(issuesAt(result, 'date')).toEqual(['Choose a date']);
    });
});

describe('reschedule schema: past slots', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(NOW);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    const schema = createRescheduleSchema(() => 'America/Chicago');
    const move = {
        date: '2026-12-11',
        time: '09:00',
        duration_minutes: 60,
        reason: 'Customer asked',
    };

    it('accepts a later slot', () => {
        expect(schema.safeParse(move).success).toBe(true);
    });

    it('rejects moving a visit to a past day', () => {
        expect(issuesAt(schema.safeParse({ ...move, date: '2026-12-01' }), 'date')).toEqual([
            'Choose today or a later date',
        ]);
    });
});

describe('slotErrorOnTime', () => {
    it('moves the server slot error onto the time field and drops the raw key', () => {
        expect(slotErrorOnTime({ starts_at: 'Slot taken', notes: 'Too long' })).toEqual({
            time: 'Slot taken',
            notes: 'Too long',
        });
    });

    it('keeps a time format error instead of overwriting it', () => {
        expect(slotErrorOnTime({ starts_at: 'Slot taken', time: 'Choose a time' })).toEqual({
            time: 'Choose a time',
        });
    });

    it('adds no key when there is no slot error, so focus logic sees no phantom error', () => {
        expect(slotErrorOnTime({ date: 'Choose a date' })).toEqual({ date: 'Choose a date' });
        expect(slotErrorOnTime({})).toEqual({});
    });
});
