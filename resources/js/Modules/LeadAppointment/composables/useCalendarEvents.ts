/**
 * The dashboard calendar's bounded read.
 *
 * FullCalendar owns the visible range; this composable owns the cache key, the
 * request and the payload validation. Keeping the month grid on a client-owned
 * query means navigating months fetches that month instead of re-reading a
 * server prop that was fixed to "now" at page load.
 */
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { defineQueryOptions, useQuery } from '@pinia/colada';
import { requestJson } from '@/lib/http';
import { LEAD_APPOINTMENT_KEY } from './queryKeys';

export type CalendarEvent = Modules.LeadAppointment.Application.Dtos.CalendarEventData;

/** Inclusive ISO dates of the visible grid. */
export interface CalendarRange {
    from: string;
    to: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null;

const isCalendarEvent = (value: unknown): value is CalendarEvent =>
    isRecord(value) &&
    typeof value.uuid === 'string' &&
    typeof value.lead_uuid === 'string' &&
    typeof value.customer_name === 'string' &&
    typeof value.starts_at_local === 'string' &&
    typeof value.timezone === 'string' &&
    typeof value.status === 'string' &&
    typeof value.kind === 'string' &&
    typeof value.region === 'string';

export const calendarEventsQuery = defineQueryOptions(
    ({ from, to, region }: CalendarRange & { region: string }) => ({
        key: [LEAD_APPOINTMENT_KEY, 'calendar-events', from, to, region],
        query: async ({ signal }): Promise<CalendarEvent[]> => {
            const params = new URLSearchParams({ from, to });

            if (region !== '') {
                params.set('region', region);
            }

            const payload = await requestJson(
                `/appointments/calendar-events?${params.toString()}`,
                { signal },
            );

            if (!isRecord(payload) || !Array.isArray(payload.data)) {
                throw new Error('The calendar feed returned an unexpected payload.');
            }

            const events: unknown[] = payload.data;

            if (!events.every(isCalendarEvent)) {
                throw new Error('The calendar feed returned an event this client cannot read.');
            }

            return events;
        },
        staleTime: 30_000,
        gcTime: 300_000,
        placeholderData: (previous: CalendarEvent[] | undefined) => previous,
    }),
);

export function useCalendarEvents(
    range: MaybeRefOrGetter<CalendarRange | null>,
    region: MaybeRefOrGetter<string>,
    enabled: MaybeRefOrGetter<boolean> = true,
) {
    const query = useQuery(() => {
        const visible = toValue(range);

        return {
            ...calendarEventsQuery({
                from: visible?.from ?? '',
                to: visible?.to ?? '',
                region: toValue(region),
            }),
            enabled: toValue(enabled) && visible !== null,
        };
    });

    return {
        events: computed(() => query.data.value ?? []),
        isFetching: computed(() => query.asyncStatus.value === 'loading'),
        isPlaceholderData: computed(() => query.isPlaceholderData.value),
        isError: computed(() => query.state.value.status === 'error'),
        retry: (): void => void query.refetch(),
    };
}
