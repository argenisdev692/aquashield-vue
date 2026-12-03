/**
 * Availability writes that are not page visits. Each one invalidates on settle,
 * because a rule, a closure or a holiday changes every cached month.
 *
 * The holiday route is throttled and re-checks its permission, so the button
 * that calls it is a convenience, never the control.
 */
import { computed } from 'vue';
import { useMutation } from '@pinia/colada';
import { requestJson } from '@/lib/http';
import {
    availabilityRulePayload,
    type AvailabilityRuleFormValues,
    type BulkClosureFormValues,
} from '../schemas/availability';
import { useLeadAppointmentInvalidator } from './useLeadAppointmentInvalidator';

type HolidayResync = Modules.LeadAppointment.Application.Dtos.HolidayResyncResultData;

const isHolidayResync = (value: unknown): value is HolidayResync =>
    typeof value === 'object' &&
    value !== null &&
    typeof (value as Record<string, unknown>).purged === 'number' &&
    typeof (value as Record<string, unknown>).created === 'number';

export function useAvailabilityMutations() {
    const onSettled = useLeadAppointmentInvalidator();

    const save = useMutation({
        mutation: ({ uuid, values }: { uuid: string | null; values: AvailabilityRuleFormValues }) =>
            requestJson(uuid === null ? '/availability-rules' : `/availability-rules/${uuid}`, {
                method: uuid === null ? 'POST' : 'PUT',
                body: availabilityRulePayload(values),
            }),
        onSettled,
    });

    const remove = useMutation({
        mutation: (uuid: string) =>
            requestJson(`/availability-rules/${uuid}`, { method: 'DELETE' }),
        onSettled,
    });

    const restore = useMutation({
        mutation: (uuid: string) =>
            requestJson(`/availability-rules/${uuid}/restore`, { method: 'PATCH' }),
        onSettled,
    });

    const close = useMutation({
        mutation: ({ from, to, reason }: BulkClosureFormValues) =>
            requestJson('/availability-exceptions/bulk-range', {
                method: 'POST',
                body: { from, to, is_available: false, reason: reason.trim() || null },
            }),
        onSettled,
    });

    const sync = useMutation({
        mutation: async (): Promise<HolidayResync> => {
            const payload = await requestJson('/availability/sync-holidays', { method: 'POST' });

            if (!isHolidayResync(payload)) {
                throw new Error('The holiday sync answered an unexpected payload.');
            }

            return payload;
        },
        onSettled,
    });

    const loading = (...statuses: { value: string }[]) =>
        computed(() => statuses.some((status) => status.value === 'loading'));

    return {
        saveRule: (uuid: string | null, values: AvailabilityRuleFormValues) =>
            save.mutateAsync({ uuid, values }),
        deleteRule: (uuid: string) => remove.mutateAsync(uuid),
        restoreRule: (uuid: string) => restore.mutateAsync(uuid),
        closeRange: (values: BulkClosureFormValues) => close.mutateAsync(values),
        syncHolidays: () => sync.mutateAsync(),
        isSaving: loading(save.asyncStatus),
        isDeleting: loading(remove.asyncStatus),
        isRestoring: loading(restore.asyncStatus),
        isClosing: loading(close.asyncStatus),
        isSyncing: loading(sync.asyncStatus),
    };
}
