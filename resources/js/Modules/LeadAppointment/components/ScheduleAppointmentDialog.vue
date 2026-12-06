<script setup lang="ts">
/**
 * The dashboard's write path from the calendar. The page stays mounted: the
 * dialog validates with Zod, posts JSON through the module composable and asks
 * the page to reload. A 422 maps back onto the same fields.
 *
 * Mount it only while open (`v-if`): the draft is seeded from the props once.
 */
import { computed, shallowRef } from 'vue';
import FormDialog from '@/Components/Forms/FormDialog.vue';
import { serverErrorFrom, useZodForm } from '@/lib/forms';
import { isServiceRegion } from '@/lib/regions';
import { useScheduleAppointment } from '../composables/useScheduleAppointment';
import {
    createAppointmentFormSchema,
    slotErrorOnTime,
    startsAtFrom,
    type AppointmentFormValues,
} from '../schemas/appointment';
import AppointmentFormFields, { type AppointmentOptions } from './AppointmentFormFields.vue';

const {
    options,
    defaultDuration,
    timezone = undefined,
    defaultDate = '',
    lead = null,
} = defineProps<{
    options: AppointmentOptions;
    defaultDuration: number;
    timezone?: string;
    defaultDate?: string;
    lead?: { uuid: string; name: string; phone: string | null; region: string | null } | null;
}>();

const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ scheduled: [] }>();

const { schedule, isPending } = useScheduleAppointment();
const fieldErrors = shallowRef<Record<string, string>>({});
const serverError = shallowRef<string | null>(null);

const initial: AppointmentFormValues = {
    lead_uuid: lead?.uuid ?? '',
    kind: 'inspection',
    date: defaultDate,
    time: '',
    duration_minutes: defaultDuration,
    region: isServiceRegion(lead?.region) ? lead.region : '',
    is_emergency: false,
    notes: '',
};

const { form, errors, submit, submitAttempts, touch, setFields } = useZodForm({
    initial,
    schema: createAppointmentFormSchema(() => timezone),
});

const mergedErrors = computed(() => slotErrorOnTime({ ...errors.value, ...fieldErrors.value }));

const change = (patch: Partial<AppointmentFormValues>): void => {
    setFields(patch);
    // The server bag described the previous payload.
    fieldErrors.value = {};
};

const send = async (): Promise<void> => {
    try {
        await schedule({
            lead_uuid: lead?.uuid ?? form.lead_uuid,
            kind: form.kind,
            starts_at: startsAtFrom(form.date, form.time),
            duration_minutes: form.duration_minutes,
            region: form.region === '' ? null : form.region,
            notes: form.notes.trim() === '' ? null : form.notes.trim(),
            is_emergency: form.is_emergency,
        });
    } catch (caught) {
        const next = serverErrorFrom(caught, 'The appointment could not be scheduled. Try again.');
        fieldErrors.value = { ...next.fieldErrors };
        serverError.value = next.serverError;

        return;
    }

    open.value = false;
    emit('scheduled');
};

const onSubmit = (): void => {
    // `form.processing` stays false for a JSON write, so guard on the mutation.
    if (isPending.value) {
        return;
    }

    serverError.value = null;
    fieldErrors.value = {};
    submit(() => void send());
};
</script>

<template>
    <FormDialog
        v-model:open="open"
        :title="lead === null ? 'Schedule a visit' : `Schedule a visit for ${lead.name}`"
        description="The office availability window, the travel buffer and the single-crew daily cap are checked on the server."
        :processing="isPending"
        :is-dirty="form.isDirty"
        :submit-attempts="submitAttempts"
        :errors="mergedErrors"
        submit-label="Schedule appointment"
        @submit="onSubmit"
    >
        <p
            v-if="serverError !== null"
            role="alert"
            class="border-aq-danger/40 bg-aq-danger/5 text-aq-danger-strong rounded-lg border px-3 py-2 text-sm"
        >
            {{ serverError }}
        </p>

        <AppointmentFormFields
            :values="form"
            :errors="mergedErrors"
            :options="options"
            :disabled="isPending"
            :timezone="timezone"
            :fixed-lead="
                lead === null ? null : { name: lead.name, phone: lead.phone, region: lead.region }
            "
            @change="change"
            @blur="touch"
        />
    </FormDialog>
</template>
