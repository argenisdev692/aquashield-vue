/**
 * Creating a lead from a client-owned panel (the dashboard modal).
 *
 * The CRUD pages submit through Inertia because creation is a page visit; the
 * dashboard stays mounted, so its modal writes JSON and reloads the pipeline
 * props afterwards. This composable is the only place that request lives.
 */
import { computed } from 'vue';
import { useMutation } from '@pinia/colada';
import { requestJson } from '@/lib/http';
import type { LeadFormValues } from '../schemas/lead';
import { useLeadAppointmentInvalidator } from './useLeadAppointmentInvalidator';

export function useCreateLead() {
    const invalidate = useLeadAppointmentInvalidator();
    const mutation = useMutation({
        mutation: (input: LeadFormValues) => requestJson('/leads', { method: 'POST', body: input }),
        onSettled: invalidate,
    });

    return {
        create: (input: LeadFormValues) => mutation.mutateAsync(input),
        isPending: computed(() => mutation.asyncStatus.value === 'loading'),
    };
}
