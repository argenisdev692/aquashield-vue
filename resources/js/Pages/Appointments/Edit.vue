<script setup lang="ts">
/**
 * Move a visit. The server records the previous slot, appends the reason to the
 * notes and re-runs the availability guard.
 */
import { computed } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import { ArrowLeft } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import DatePickerField from '@/Components/Forms/DatePickerField.vue';
import FormActions from '@/Components/Forms/FormActions.vue';
import NumberField from '@/Components/Forms/NumberField.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import TimeField from '@/Components/Forms/TimeField.vue';
import UnsavedChangesDialog from '@/Components/Forms/UnsavedChangesDialog.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Tag } from '@/Components/ui/tag';
import { formatDateTime, todayIso } from '@/lib/date';
import { useFocusFirstInvalid, useUnsavedChangesWarning, useZodForm } from '@/lib/forms';
import { useNavigationGuard } from '@/lib/leave-guard';
import AvailabilityNotice from '@/Modules/LeadAppointment/components/AvailabilityNotice.vue';
import { useLeadAppointmentInvalidator } from '@/Modules/LeadAppointment/composables/useLeadAppointmentInvalidator';
import {
    createRescheduleSchema,
    durationBetween,
    localParts,
    slotErrorOnTime,
    startsAtFrom,
} from '@/Modules/LeadAppointment/schemas/appointment';
import { humanize, statusVariant } from './components/appointmentDisplay';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { appointment } = defineProps<{
    appointment: Modules.LeadAppointment.Application.Dtos.AppointmentData;
}>();

const parts = localParts(appointment.starts_at_local);

const { form, errors, submit, submitAttempts, touch, setField } = useZodForm({
    initial: {
        date: parts.date,
        time: parts.time,
        duration_minutes: durationBetween(appointment.starts_at, appointment.ends_at) ?? 60,
        reason: '',
    },
    schema: createRescheduleSchema(() => appointment.timezone),
});

/* The slot error shows once, under Time; each message prints once, under its field. */
const fieldErrors = computed(() => slotErrorOnTime(errors.value));
useFocusFirstInvalid(submitAttempts, fieldErrors);

const invalidate = useLeadAppointmentInvalidator();
const guard = useNavigationGuard(() => form.isDirty);
useUnsavedChangesWarning(() => form.isDirty);

const onSubmit = (): void => {
    submit(() =>
        form
            .transform((data) => ({
                starts_at: startsAtFrom(data.date, data.time),
                duration_minutes: data.duration_minutes,
                reason: data.reason,
            }))
            .post(`/appointments/${appointment.uuid}/reschedule`, {
                preserveScroll: true,
                onSuccess: invalidate,
            }),
    );
};
</script>

<template>
    <Head :title="`Reschedule ${appointment.customer_name}`" />
    <PageHeader :title="`Reschedule ${appointment.customer_name}`">
        <template #actions>
            <Button as-child variant="outline" size="header" class="gap-2">
                <Link :href="`/appointments/${appointment.uuid}`">
                    <ArrowLeft class="size-4" aria-hidden="true" />
                    Back to appointment
                </Link>
            </Button>
        </template>
    </PageHeader>

    <div class="mx-auto mt-6 flex w-full max-w-2xl flex-col gap-6">
        <section
            class="border-surface-200 bg-surface-50 dark:border-surface-800 dark:bg-surface-800/40 rounded-xl border p-4"
        >
            <div class="flex flex-wrap items-center gap-2">
                <h2 class="text-surface-900 dark:text-surface-0 text-sm font-semibold">
                    Current slot
                </h2>
                <Tag :variant="statusVariant(appointment.status)">
                    {{ humanize(appointment.status) }}
                </Tag>
                <span class="text-surface-500 dark:text-surface-300 text-xs">
                    {{ humanize(appointment.kind) }}
                </span>
            </div>
            <p class="text-surface-600 dark:text-surface-300 mt-1 text-sm tabular-nums">
                {{
                    formatDateTime(appointment.starts_at_local, 'en-US', {
                        dateStyle: 'full',
                        timeStyle: 'short',
                        timeZone: appointment.timezone,
                    })
                }}
            </p>
            <p class="text-surface-500 dark:text-surface-300 text-xs">
                {{ appointment.timezone }} · {{ humanize(appointment.region) }} ·
                {{ appointment.address_line }}
            </p>
        </section>

        <form
            class="border-surface-200 bg-surface-0 dark:border-surface-800 dark:bg-surface-900 flex flex-col gap-4 rounded-xl border p-4 sm:p-6"
            novalidate
            @submit.prevent="onSubmit"
        >
            <div class="grid gap-4 sm:grid-cols-2">
                <div class="flex flex-col gap-2">
                    <DatePickerField
                        label="New date"
                        name="date"
                        required
                        :clearable="false"
                        :min="todayIso(appointment.timezone)"
                        :model-value="form.date || null"
                        :error="fieldErrors.date"
                        @update:model-value="setField('date', $event ?? '')"
                        @blur="touch('date')"
                    />
                    <AvailabilityNotice
                        :date="form.date"
                        :region="appointment.region"
                        @pick-date="setField('date', $event)"
                    />
                </div>
                <TimeField
                    label="New start time"
                    name="time"
                    :hint="`Times are read in ${appointment.timezone}.`"
                    required
                    :model-value="form.time"
                    :error="fieldErrors.time"
                    @update:model-value="setField('time', $event)"
                    @blur="touch('time')"
                />
                <NumberField
                    label="Duration"
                    name="duration_minutes"
                    :min="15"
                    :max="480"
                    :step="15"
                    suffix="minutes"
                    required
                    :model-value="form.duration_minutes"
                    :error="errors.duration_minutes"
                    @update:model-value="setField('duration_minutes', $event ?? 15)"
                    @blur="touch('duration_minutes')"
                />
            </div>

            <TextareaField
                label="Reason"
                name="reason"
                :rows="3"
                required
                placeholder="Customer asked for a later window, adjuster availability…"
                hint="The reason is appended to the appointment notes and sent to the customer."
                :model-value="form.reason"
                :error="errors.reason"
                @update:model-value="setField('reason', $event)"
                @blur="touch('reason')"
            />

            <FormActions
                class="mt-4"
                submit-label="Reschedule appointment"
                cancel-label="Cancel"
                :loading="form.processing"
                :disabled="form.processing"
                @cancel="router.visit(`/appointments/${appointment.uuid}`)"
            />
        </form>
    </div>

    <UnsavedChangesDialog :guard="guard" />
</template>
