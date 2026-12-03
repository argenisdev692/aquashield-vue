/**
 * A bounded window of the resolved availability feed (weekly rule → exception
 * → holiday), keyed by its own bounds. The appointment form's day notice and
 * the availability month grid share this key.
 */
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { defineQueryOptions, useQuery } from '@pinia/colada';
import type { AvailabilityDay } from '@/lib/availability';
import { requestJson } from '@/lib/http';
import { LEAD_APPOINTMENT_KEY } from './queryKeys';

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null;

const isWindow = (value: unknown): boolean =>
    isRecord(value) && typeof value.start === 'string' && typeof value.end === 'string';

const isCalendarDay = (value: unknown): value is AvailabilityDay =>
    isRecord(value) &&
    typeof value.date === 'string' &&
    typeof value.is_open === 'boolean' &&
    typeof value.source === 'string' &&
    (value.reason === null || typeof value.reason === 'string') &&
    Array.isArray(value.windows) &&
    value.windows.every(isWindow);

export const availabilityWindowQuery = defineQueryOptions(
    ({ from, to, region }: { from: string; to: string; region: string | null }) => ({
        key: [LEAD_APPOINTMENT_KEY, 'availability-calendar', from, to, region],
        query: async ({ signal }): Promise<AvailabilityDay[]> => {
            const params = new URLSearchParams({ from, to });

            if (region !== null) {
                params.set('region', region);
            }

            const payload = await requestJson(`/availability/calendar?${params.toString()}`, {
                signal,
            });

            if (!isRecord(payload) || !Array.isArray(payload.data)) {
                throw new Error('The availability feed returned an unexpected payload.');
            }

            const days: unknown[] = payload.data;

            // A dropped day would read as "closed", so an unreadable one fails.
            if (!days.every(isCalendarDay)) {
                throw new Error('The availability feed returned a day this client cannot read.');
            }

            return days;
        },
        staleTime: 30_000,
        gcTime: 300_000,
    }),
);

export function useAvailabilityWindow(
    from: MaybeRefOrGetter<string>,
    to: MaybeRefOrGetter<string>,
    region: MaybeRefOrGetter<string | null>,
    enabled: MaybeRefOrGetter<boolean> = true,
) {
    const query = useQuery(() => ({
        ...availabilityWindowQuery({
            from: toValue(from),
            to: toValue(to),
            region: toValue(region),
        }),
        enabled: toValue(enabled) && toValue(from) !== '' && toValue(to) !== '',
    }));

    return {
        days: computed(() => query.data.value ?? []),
        isPending: computed(() => query.state.value.status === 'pending'),
        isError: computed(() => query.state.value.status === 'error'),
    };
}

/** The month grid's read: the previous month stays on screen while the next loads. */
export function useAvailabilityMonth(from: MaybeRefOrGetter<string>, to: MaybeRefOrGetter<string>) {
    const query = useQuery(() => ({
        ...availabilityWindowQuery({ from: toValue(from), to: toValue(to), region: null }),
        placeholderData: (previous: AvailabilityDay[] | undefined) => previous,
    }));

    return {
        days: computed(() => query.data.value ?? []),
        isPending: computed(() => query.state.value.status === 'pending'),
        isFetching: computed(() => query.asyncStatus.value === 'loading'),
        isError: computed(() => query.state.value.status === 'error'),
        retry: () => void query.refetch(),
    };
}
