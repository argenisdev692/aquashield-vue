/**
 * Leads still in the `new` stage, for the header bell. The key sits under the
 * module prefix, so any lead write that invalidates it refreshes the bell.
 */
import { useHeaderFeed } from '@/Modules/Shell/composables/useHeaderFeed';
import { LEAD_APPOINTMENT_KEY } from './queryKeys';

export function useNewLeads() {
    return useHeaderFeed<Modules.LeadAppointment.Application.Dtos.NewLeadPreviewData>({
        key: [LEAD_APPOINTMENT_KEY, 'new-leads'],
        url: '/leads/new-summary',
        permission: 'VIEW_ANY_LEAD',
    });
}
