<script setup lang="ts">
/** Create and edit share one form; an `exception` switches it to an update. */
import type { HTMLAttributes } from 'vue';
import { router } from '@inertiajs/vue3';
import FormActions from '@/Components/Forms/FormActions.vue';
import UnsavedChangesDialog from '@/Components/Forms/UnsavedChangesDialog.vue';
import { todayIso } from '@/lib/date';
import { useFocusFirstInvalid, useUnsavedChangesWarning, useZodForm } from '@/lib/forms';
import { useNavigationGuard } from '@/lib/leave-guard';
import { cn } from '@/lib/utils';
import { useLeadAppointmentInvalidator } from '@/Modules/LeadAppointment/composables/useLeadAppointmentInvalidator';
import {
    createAvailabilityExceptionSchema,
    wireWindow,
} from '@/Modules/LeadAppointment/schemas/availability';
import ExceptionFormFields from './ExceptionFormFields.vue';

/* Two roots (content and dialog), so the page's class is applied by hand. */
defineOptions({ inheritAttrs: false });

const {
    exception = undefined,
    defaults = undefined,
    timezone = undefined,
    class: className = undefined,
} = defineProps<{
    exception?: Modules.LeadAppointment.Application.Dtos.AvailabilityExceptionData;
    defaults?: { date: string | null; is_available: boolean };
    /** The company zone that decides which day is "today". */
    timezone?: string;
    class?: HTMLAttributes['class'];
}>();

const { form, errors, submit, submitAttempts, touch, setFields } = useZodForm({
    initial: {
        date: exception?.date ?? defaults?.date ?? '',
        is_available: exception?.is_available ?? defaults?.is_available ?? false,
        start_time: exception?.start_time ?? '08:00',
        end_time: exception?.end_time ?? '17:00',
        reason: exception?.reason ?? '',
    },
    schema: createAvailabilityExceptionSchema(() => timezone, exception?.date),
});

const invalidate = useLeadAppointmentInvalidator();
const guard = useNavigationGuard(() => form.isDirty);
useUnsavedChangesWarning(() => form.isDirty);
// Each message prints once, under its field; focus lands on the first invalid one.
useFocusFirstInvalid(submitAttempts, errors);

const onSubmit = (): void => {
    submit(() => {
        const request = form.transform((data) => ({
            date: data.date,
            is_available: data.is_available,
            ...wireWindow(data),
            reason: data.reason.trim() || null,
        }));
        const options = { preserveScroll: true, onSuccess: invalidate };

        if (exception) {
            request.put(`/availability/${exception.uuid}`, options);

            return;
        }

        request.post('/availability', options);
    });
};
</script>

<template>
    <div :class="cn('mx-auto flex w-full max-w-3xl flex-col gap-6', className)">
        <form
            class="border-surface-200 bg-surface-0 dark:border-surface-800 dark:bg-surface-900 rounded-xl border p-4 sm:p-6"
            novalidate
            @submit.prevent="onSubmit"
        >
            <ExceptionFormFields
                :values="form"
                :errors="errors"
                :disabled="form.processing"
                :source="exception?.source"
                :min-date="todayIso(timezone)"
                @change="setFields"
                @blur="touch"
            />
            <FormActions
                class="mt-8"
                :submit-label="exception ? 'Save changes' : 'Save day'"
                cancel-label="Cancel"
                :loading="form.processing"
                :disabled="form.processing"
                @cancel="router.visit('/availability')"
            />
        </form>
    </div>

    <UnsavedChangesDialog :guard="guard" />
</template>
