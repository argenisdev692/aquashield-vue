<script setup lang="ts">
/**
 * Book a visit for an existing lead. The availability window, the travel buffer
 * and the daily cap are enforced by the scheduling action on the server.
 */
import { computed } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import { ArrowLeft } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import FormActions from '@/Components/Forms/FormActions.vue';
import UnsavedChangesDialog from '@/Components/Forms/UnsavedChangesDialog.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { useFocusFirstInvalid, useUnsavedChangesWarning, useZodForm } from '@/lib/forms';
import { useNavigationGuard } from '@/lib/leave-guard';
import AppointmentFormFields, {
    type AppointmentOptions,
} from '@/Modules/LeadAppointment/components/AppointmentFormFields.vue';
import { useLeadAppointmentInvalidator } from '@/Modules/LeadAppointment/composables/useLeadAppointmentInvalidator';
import {
    createAppointmentFormSchema,
    slotErrorOnTime,
    startsAtFrom,
    type AppointmentFormValues,
} from '@/Modules/LeadAppointment/schemas/appointment';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { options, defaults } = defineProps<{
    options: AppointmentOptions;
    defaults: { duration_minutes: number; timezone: string };
}>();

const initial: AppointmentFormValues = {
    lead_uuid: '',
    kind: 'inspection',
    date: '',
    time: '',
    duration_minutes: defaults.duration_minutes,
    region: '',
    is_emergency: false,
    notes: '',
};

const { form, errors, submit, submitAttempts, touch, setFields } = useZodForm({
    initial,
    schema: createAppointmentFormSchema(() => defaults.timezone),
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
                lead_uuid: data.lead_uuid,
                kind: data.kind,
                starts_at: startsAtFrom(data.date, data.time),
                duration_minutes: data.duration_minutes,
                region: data.region === '' ? null : data.region,
                notes: data.notes.trim() === '' ? null : data.notes.trim(),
                is_emergency: data.is_emergency,
            }))
            .post('/appointments', { preserveScroll: true, onSuccess: invalidate }),
    );
};
</script>

<template>
    <Head title="New appointment" />
    <PageHeader
        title="Schedule a visit"
        subtitle="The office's availability windows and the single-crew daily cap are checked on the server."
    >
        <template #actions>
            <Button as-child variant="outline" size="header" class="gap-2">
                <Link href="/appointments">
                    <ArrowLeft class="size-4" aria-hidden="true" />
                    Back to appointments
                </Link>
            </Button>
        </template>
    </PageHeader>

    <div class="mx-auto mt-6 flex w-full max-w-3xl flex-col gap-6">
        <form
            class="border-surface-200 bg-surface-0 dark:border-surface-800 dark:bg-surface-900 rounded-xl border p-4 sm:p-6"
            novalidate
            @submit.prevent="onSubmit"
        >
            <AppointmentFormFields
                :values="form"
                :errors="fieldErrors"
                :options="options"
                :disabled="form.processing"
                :timezone="defaults.timezone"
                @change="setFields"
                @blur="touch"
            />

            <FormActions
                class="mt-8"
                submit-label="Schedule appointment"
                cancel-label="Cancel"
                :loading="form.processing"
                :disabled="form.processing"
                @cancel="router.visit('/appointments')"
            />
        </form>
    </div>

    <UnsavedChangesDialog :guard="guard" />
</template>
