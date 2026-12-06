import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    availabilityRulePayload,
    availabilityRuleSchema,
    createAvailabilityExceptionSchema,
    createBulkClosureSchema,
    wireWindow,
    type AvailabilityExceptionFormValues,
} from './availability';

/*
 * The schemas judge "today" in the company zone, so the clock is pinned: 10:00 on
 * 2026-12-06 in Chicago. Only `Date` is faked.
 */
beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-06T16:00:00Z'));
});

afterEach(() => {
    vi.useRealTimers();
});

const chicago = (): string => 'America/Chicago';
const availabilityExceptionSchema = createAvailabilityExceptionSchema(chicago);
const bulkClosureSchema = createBulkClosureSchema(chicago);

const openDay: AvailabilityExceptionFormValues = {
    date: '2026-12-24',
    is_available: true,
    start_time: '08:00',
    end_time: '12:00',
    reason: 'Christmas Eve',
};

describe('availabilityExceptionSchema', () => {
    it('accepts an open day with a valid window', () => {
        expect(availabilityExceptionSchema.safeParse(openDay).success).toBe(true);
    });

    it('accepts a closed day without a window', () => {
        expect(
            availabilityExceptionSchema.safeParse({
                ...openDay,
                is_available: false,
                start_time: '',
                end_time: '',
            }).success,
        ).toBe(true);
    });

    it('rejects an end at or before the start', () => {
        const result = availabilityExceptionSchema.safeParse({ ...openDay, end_time: '08:00' });

        expect(result.success).toBe(false);

        if (!result.success) {
            expect(result.error.issues[0]?.path).toEqual(['end_time']);
        }
    });

    it('rejects a 24-hour clock that is not HH:MM', () => {
        const result = availabilityExceptionSchema.safeParse({ ...openDay, start_time: '8:00' });

        expect(result.success).toBe(false);

        if (!result.success) {
            expect(result.error.issues[0]?.path).toEqual(['start_time']);
        }
    });

    it('rejects a malformed date and an over-long reason', () => {
        expect(
            availabilityExceptionSchema.safeParse({ ...openDay, date: '24/12/2026' }).success,
        ).toBe(false);
        expect(
            availabilityExceptionSchema.safeParse({ ...openDay, reason: 'x'.repeat(256) }).success,
        ).toBe(false);
    });
});

describe('bulkClosureSchema', () => {
    it('rejects a range that ends before it starts', () => {
        const result = bulkClosureSchema.safeParse({
            from: '2026-12-10',
            to: '2026-12-09',
            reason: '',
        });

        expect(result.success).toBe(false);

        if (!result.success) {
            expect(result.error.issues[0]?.path).toEqual(['to']);
        }
    });

    it('accepts a single-day range', () => {
        expect(
            bulkClosureSchema.safeParse({ from: '2026-12-10', to: '2026-12-10', reason: '' })
                .success,
        ).toBe(true);
    });

    it('rejects a range that starts before today, on the first day only', () => {
        const result = bulkClosureSchema.safeParse({
            from: '2026-12-05',
            to: '2026-12-08',
            reason: '',
        });

        expect(result.success).toBe(false);
        expect(result.error?.issues.map((issue) => [issue.path[0], issue.message])).toEqual([
            ['from', 'Choose today or a later date'],
        ]);
    });

    it('accepts a range that starts today', () => {
        expect(
            bulkClosureSchema.safeParse({ from: '2026-12-06', to: '2026-12-08', reason: '' })
                .success,
        ).toBe(true);
    });
});

describe('closure dates before today', () => {
    it('rejects a new exception for a day that is over', () => {
        const result = availabilityExceptionSchema.safeParse({ ...openDay, date: '2026-12-05' });

        expect(result.error?.issues.map((issue) => [issue.path[0], issue.message])).toEqual([
            ['date', 'Choose today or a later date'],
        ]);
    });

    it('accepts today', () => {
        expect(
            availabilityExceptionSchema.safeParse({ ...openDay, date: '2026-12-06' }).success,
        ).toBe(true);
    });

    it('lets an existing past exception keep its date while its reason changes', () => {
        const editing = createAvailabilityExceptionSchema(chicago, '2026-11-26');

        expect(
            editing.safeParse({ ...openDay, date: '2026-11-26', reason: 'Thanksgiving, edited' })
                .success,
        ).toBe(true);
    });

    it('still rejects moving an existing exception to another past day', () => {
        const editing = createAvailabilityExceptionSchema(chicago, '2026-11-26');

        expect(editing.safeParse({ ...openDay, date: '2026-11-25' }).success).toBe(false);
    });

    it('judges the day in the company zone, not in UTC', () => {
        // 03:00 UTC on the 7th is still the 6th in Chicago.
        vi.setSystemTime(new Date('2026-12-07T03:00:00Z'));

        expect(
            availabilityExceptionSchema.safeParse({ ...openDay, date: '2026-12-06' }).success,
        ).toBe(true);
    });
});

describe('availabilityRuleSchema', () => {
    it('rejects an inverted weekly window', () => {
        const result = availabilityRuleSchema.safeParse({
            day_of_week: '1',
            start_time: '17:00',
            end_time: '09:00',
            is_available: true,
        });

        expect(result.success).toBe(false);
    });

    it('rejects a weekday outside the 0-6 range', () => {
        expect(
            availabilityRuleSchema.safeParse({
                day_of_week: '7',
                start_time: '08:00',
                end_time: '17:00',
                is_available: true,
            }).success,
        ).toBe(false);
    });

    it('preserves a closed rule when building the wire payload', () => {
        expect(
            availabilityRulePayload({
                day_of_week: '1',
                start_time: '08:00',
                end_time: '17:00',
                is_available: false,
            }),
        ).toEqual({
            day_of_week: 1,
            start_time: '08:00',
            end_time: '17:00',
            is_available: false,
        });
    });
});

describe('wireWindow', () => {
    it('keeps the window for an open day', () => {
        expect(wireWindow(openDay)).toEqual({ start_time: '08:00', end_time: '12:00' });
    });

    it('sends null times for a closed day', () => {
        expect(wireWindow({ ...openDay, is_available: false })).toEqual({
            start_time: null,
            end_time: null,
        });
    });

    it('sends null times when the window never became valid', () => {
        expect(wireWindow({ ...openDay, start_time: '' })).toEqual({
            start_time: null,
            end_time: null,
        });
    });
});
