<script setup lang="ts">
/**
 * The pipeline's quick-add modal. It reuses the create-page fields and posts
 * JSON, so the dashboard stays on the pipeline. Mount it only while open.
 */
import { computed, shallowRef } from 'vue';
import FormDialog from '@/Components/Forms/FormDialog.vue';
import { serverErrorFrom, useZodForm } from '@/lib/forms';
import LeadForm, { type LeadFormOptions } from '@/Modules/LeadAppointment/components/LeadForm.vue';
import { useCreateLead } from '@/Modules/LeadAppointment/composables/useCreateLead';
import {
    emptyLeadFormValues,
    leadFormSchema,
    type LeadFormValues,
} from '@/Modules/LeadAppointment/schemas/lead';

const { options, googleMapsApiKey } = defineProps<{
    options: LeadFormOptions;
    googleMapsApiKey: string;
}>();

const open = defineModel<boolean>('open', { required: true });
const emit = defineEmits<{ created: [] }>();

const { create, isPending } = useCreateLead();
const fieldErrors = shallowRef<Record<string, string>>({});
const serverError = shallowRef<string | null>(null);

const { form, errors, submit, submitAttempts, touch, setFields } = useZodForm({
    initial: { ...emptyLeadFormValues },
    schema: leadFormSchema,
});

const mergedErrors = computed(() => ({ ...errors.value, ...fieldErrors.value }));

const change = (patch: Partial<LeadFormValues>): void => {
    setFields(patch);
    // A corrected field must not keep its old 422.
    fieldErrors.value = {};
};

const send = async (): Promise<void> => {
    try {
        await create(form.data());
    } catch (caught) {
        const next = serverErrorFrom(caught, 'The lead could not be created. Try again.');
        fieldErrors.value = { ...next.fieldErrors };
        serverError.value = next.serverError;

        return;
    }

    open.value = false;
    emit('created');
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
        title="New lead"
        description="Log a lead the office took by phone, referral or walk-in. Meta Ads leads arrive through the ingest endpoint."
        :processing="isPending"
        :is-dirty="form.isDirty"
        :submit-attempts="submitAttempts"
        :errors="mergedErrors"
        submit-label="Create lead"
        content-class="sm:max-w-2xl"
        @submit="onSubmit"
    >
        <p
            v-if="serverError !== null"
            role="alert"
            class="border-aq-danger/40 bg-aq-danger/5 text-aq-danger-strong rounded-lg border px-3 py-2 text-sm"
        >
            {{ serverError }}
        </p>

        <LeadForm
            :values="form"
            :errors="mergedErrors"
            :options="options"
            mode="create"
            :google-maps-api-key="googleMapsApiKey"
            :show-preferred-language="false"
            :show-company="false"
            @change="change"
            @blur="touch"
        />
    </FormDialog>
</template>
