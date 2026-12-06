import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    createLeadFormSchema,
    emptyLeadFormValues,
    leadFormSchema,
    type LeadFormValues,
} from './lead';

/* 10:00 on 2026-12-06 in Chicago. Only `Date` is faked. */
beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-06T16:00:00Z'));
});

afterEach(() => {
    vi.useRealTimers();
});

const lead: LeadFormValues = {
    ...emptyLeadFormValues,
    first_name: 'Ada',
    last_name: 'Lovelace',
    email: 'ada@example.com',
    region: 'houston',
};

const messages = (values: LeadFormValues, schema = leadFormSchema): [string, string][] =>
    (schema.safeParse(values).error?.issues ?? []).map((issue) => [
        String(issue.path[0]),
        issue.message,
    ]);

describe('lead follow-up date', () => {
    it('accepts today and later, and an empty date', () => {
        expect(messages({ ...lead, follow_up_date: '2026-12-06' })).toEqual([]);
        expect(messages({ ...lead, follow_up_date: '2026-12-20' })).toEqual([]);
        expect(messages({ ...lead, follow_up_date: '' })).toEqual([]);
    });

    it('rejects a day that is over', () => {
        expect(messages({ ...lead, follow_up_date: '2026-12-05' })).toEqual([
            ['follow_up_date', 'Choose today or a later date'],
        ]);
    });

    it('does not re-judge the date the lead already holds', () => {
        const editing = createLeadFormSchema({ follow_up_date: '2026-11-20', inspection_date: '' });

        expect(messages({ ...lead, follow_up_date: '2026-11-20' }, editing)).toEqual([]);
        expect(messages({ ...lead, follow_up_date: '2026-11-21' }, editing)).toEqual([
            ['follow_up_date', 'Choose today or a later date'],
        ]);
    });

    it('judges the day in the lead region zone, not in UTC', () => {
        // 05:30 UTC on the 7th: 23:30 on the 6th in Chicago, 00:30 on the 7th in New York.
        vi.setSystemTime(new Date('2026-12-07T05:30:00Z'));

        expect(messages({ ...lead, follow_up_date: '2026-12-06', region: 'houston' })).toEqual([]);
        expect(messages({ ...lead, follow_up_date: '2026-12-06', region: 'florida' })).toEqual([
            ['follow_up_date', 'Choose today or a later date'],
        ]);
    });
});

describe('lead inspection date', () => {
    const past = '2026-12-01';

    it.each(['', 'pending', 'confirmed'] as const)(
        'rejects a past day while the inspection is %j',
        (inspection_status) => {
            expect(
                messages({ ...lead, inspection_date: past, inspection_status }).map(
                    ([field]) => field,
                ),
            ).toEqual(['inspection_date']);
        },
    );

    it.each(['completed', 'declined'] as const)(
        'allows a past day once the inspection is %s',
        (inspection_status) => {
            expect(messages({ ...lead, inspection_date: past, inspection_status })).toEqual([]);
        },
    );

    it('allows today and later while pending', () => {
        expect(
            messages({ ...lead, inspection_date: '2026-12-06', inspection_status: 'pending' }),
        ).toEqual([]);
    });

    it('does not re-judge a stored past date on an unrelated edit', () => {
        const editing = createLeadFormSchema({ follow_up_date: '', inspection_date: past });

        expect(
            messages({ ...lead, inspection_date: past, inspection_status: 'pending' }, editing),
        ).toEqual([]);
    });
});
