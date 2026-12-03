/**
 * Appointment detail for the dashboard drawer.
 *
 * The month grid only receives the slim event projection. Opening an event
 * asks the appointment file for the rest on demand, so a page load never ships
 * a month of notes and contact details that nobody opened.
 */
import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { defineQueryOptions, useQuery } from '@pinia/colada';
import { requestJson } from '@/lib/http';
import { LEAD_APPOINTMENT_KEY } from './queryKeys';

export type AppointmentDetail = Modules.LeadAppointment.Application.Dtos.AppointmentData;

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null;

const nullableString = (value: unknown): boolean => value === null || typeof value === 'string';

const isAppointmentDetail = (value: unknown): value is AppointmentDetail =>
    isRecord(value) &&
    typeof value.uuid === 'string' &&
    typeof value.lead_uuid === 'string' &&
    typeof value.customer_name === 'string' &&
    nullableString(value.customer_email) &&
    nullableString(value.customer_phone) &&
    typeof value.address_line === 'string' &&
    typeof value.kind === 'string' &&
    typeof value.status === 'string' &&
    typeof value.starts_at === 'string' &&
    typeof value.ends_at === 'string' &&
    typeof value.starts_at_local === 'string' &&
    typeof value.ends_at_local === 'string' &&
    typeof value.timezone === 'string' &&
    typeof value.region === 'string' &&
    nullableString(value.previous_starts_at) &&
    nullableString(value.google_event_id) &&
    nullableString(value.notes) &&
    nullableString(value.cancel_reason) &&
    nullableString(value.created_at) &&
    nullableString(value.deleted_at);

export const appointmentDetailQuery = defineQueryOptions((uuid: string) => ({
    key: [LEAD_APPOINTMENT_KEY, 'appointment', uuid],
    query: async ({ signal }): Promise<AppointmentDetail> => {
        const payload = await requestJson(`/appointments/${encodeURIComponent(uuid)}`, { signal });

        if (!isAppointmentDetail(payload)) {
            throw new Error('The appointment returned a payload this client cannot read.');
        }

        return payload;
    },
    staleTime: 30_000,
    gcTime: 300_000,
}));

export function useAppointmentDetail(
    uuid: MaybeRefOrGetter<string | null>,
    enabled: MaybeRefOrGetter<boolean> = true,
) {
    const query = useQuery(() => {
        const id = toValue(uuid);

        return {
            ...appointmentDetailQuery(id ?? ''),
            enabled: toValue(enabled) && id !== null,
        };
    });

    return {
        appointment: computed(() => query.data.value ?? null),
        isPending: computed(() => query.state.value.status === 'pending'),
        isError: computed(() => query.state.value.status === 'error'),
    };
}
