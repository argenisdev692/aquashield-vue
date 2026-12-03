/**
 * Invalidate every client-owned LeadAppointment read after an Inertia write.
 *
 * A stage change, a lead edit and an appointment lifecycle action are page
 * visits, not Colada mutations, so the page owns the call. A single prefix keeps
 * the dashboard panel, the calendar feed and the drawer from drifting apart.
 */
import { useQueryCache } from '@pinia/colada';
import { LEAD_APPOINTMENT_KEY } from './queryKeys';

export function useLeadAppointmentInvalidator(): () => void {
    const queryCache = useQueryCache();

    return () => {
        void queryCache.invalidateQueries({ key: [LEAD_APPOINTMENT_KEY] });
    };
}
