import { describe, expect, it } from 'vitest';
import { formatUtcDateTime, formatWallClockDateTime, pastSlotField, wallClockNow } from './date';

describe('wallClockNow', () => {
    it('reads the wall clock of the given zone, across the date line', () => {
        const instant = new Date('2026-12-10T03:30:00Z');

        expect(wallClockNow('America/Chicago', instant)).toEqual({
            date: '2026-12-09',
            time: '21:30',
        });
        expect(wallClockNow('UTC', instant)).toEqual({ date: '2026-12-10', time: '03:30' });
    });

    it('prints midnight as 00, never 24', () => {
        expect(wallClockNow('UTC', new Date('2026-12-10T00:05:00Z')).time).toBe('00:05');
    });
});

describe('pastSlotField', () => {
    const now = new Date('2026-12-10T16:00:00Z'); // 10:00 in Chicago

    it.each([
        ['2026-12-09', '15:00', 'date'],
        ['2026-12-10', '09:59', 'time'],
        ['2026-12-10', '10:00', 'time'],
        ['2026-12-10', '10:01', null],
        ['2026-12-11', '00:00', null],
    ])('%s %s -> %s', (date, time, expected) => {
        expect(pastSlotField(date, time, 'America/Chicago', now)).toBe(expected);
    });

    it('ignores a missing time and a malformed date', () => {
        expect(pastSlotField('2026-12-10', '', 'America/Chicago', now)).toBeNull();
        expect(pastSlotField('', '09:00', 'America/Chicago', now)).toBeNull();
        expect(pastSlotField('2026-02-31', '09:00', 'America/Chicago', now)).toBeNull();
    });
});

describe('formatUtcDateTime', () => {
    it('renders the UTC calendar day even when the instant is tomorrow locally', () => {
        const formatted = formatUtcDateTime('2026-11-27T02:00:00+00:00');

        expect(formatted).toContain('Nov 27, 2026');
        expect(formatted).toContain('UTC');
    });
});

describe('formatWallClockDateTime', () => {
    it('keeps the wall clock encoded by the server offset', () => {
        const formatted = formatWallClockDateTime('2026-11-28T10:00:00-05:00', 'en-US', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: false,
        });

        expect(formatted).toBe('10:00');
    });

    it('returns an empty string for a missing value', () => {
        expect(formatWallClockDateTime(null)).toBe('');
    });
});
