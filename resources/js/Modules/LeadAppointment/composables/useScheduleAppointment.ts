/**
 * Scheduling a visit from a client-owned panel (the dashboard calendar).
 *
 * The appointment CRUD pages submit through Inertia because a scheduling write
 * is a page visit. The dashboard is already mounted and must stay on the
 * calendar, so its date click posts JSON here and the page reloads its server
 * props afterwards. This composable is the only place that request lives.
 */
import { computed } from 'vue';
import { useMutation } from '@pinia/colada';
import { requestJson } from '@/lib/http';
import { useLeadAppointmentInvalidator } from './useLeadAppointmentInvalidator';

export interface ScheduleAppointmentInput {
    lead_uuid: string;
    kind: Modules.LeadAppointment.Domain.Enums.AppointmentKind;
    starts_at: string;
    duration_minutes: number | null;
    region: string | null;
    notes: string | null;
    is_emergency: boolean;
}

export function useScheduleAppointment() {
    const invalidate = useLeadAppointmentInvalidator();
    const mutation = useMutation({
        mutation: (input: ScheduleAppointmentInput) =>
            requestJson('/appointments', { method: 'POST', body: input }),
        onSettled: invalidate,
    });

    return {
        schedule: (input: ScheduleAppointmentInput) => mutation.mutateAsync(input),
        isPending: computed(() => mutation.asyncStatus.value === 'loading'),
    };
}
