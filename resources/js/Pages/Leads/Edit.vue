<script setup lang="ts">
/**
 * Update identity, property, qualification and inspection. Stage changes have
 * their own endpoint because the transition map is a server invariant.
 */
import { Head, Link, router } from '@inertiajs/vue3';
import { ArrowLeft } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import FormActions from '@/Components/Forms/FormActions.vue';
import UnsavedChangesDialog from '@/Components/Forms/UnsavedChangesDialog.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { useFocusFirstInvalid, useUnsavedChangesWarning, useZodForm } from '@/lib/forms';
import { useNavigationGuard } from '@/lib/leave-guard';
import { regionForAddress } from '@/lib/regions';
import LeadForm, { type LeadFormOptions } from '@/Modules/LeadAppointment/components/LeadForm.vue';
import { useLeadAppointmentInvalidator } from '@/Modules/LeadAppointment/composables/useLeadAppointmentInvalidator';
import { createLeadFormSchema, type LeadFormValues } from '@/Modules/LeadAppointment/schemas/lead';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { lead } = defineProps<{
    lead: Modules.LeadAppointment.Application.Dtos.LeadData;
    options: LeadFormOptions;
    googleMapsApiKey: string;
}>();

const INSPECTION_STATUSES = ['pending', 'confirmed', 'completed', 'declined'] as const;

const valuesFromLead = (): LeadFormValues => {
    const derived = regionForAddress(lead.state ?? '', lead.city ?? '', lead.zip_code ?? '');
    const stored =
        lead.region === 'houston' || lead.region === 'dallas' || lead.region === 'florida'
            ? lead.region
            : '';

    return {
        first_name: lead.first_name,
        last_name: lead.last_name,
        company_name: lead.company_name ?? '',
        email: lead.email ?? '',
        phone: lead.phone ?? '',
        address: lead.address ?? '',
        address_2: lead.address2 ?? '',
        city: lead.city ?? '',
        state: lead.state === 'TX' || lead.state === 'FL' ? lead.state : '',
        zip_code: lead.zip_code ?? '',
        region: derived !== '' ? derived : stored,
        damage_description: lead.damage_description ?? '',
        insurance_property: lead.insurance_property,
        intent_to_claim: lead.intent_to_claim ?? false,
        is_emergency: lead.is_emergency,
        follow_up_date: lead.follow_up_date ?? '',
        inspection_date: lead.inspection_date ?? '',
        inspection_time: lead.inspection_time ?? '',
        inspection_status:
            INSPECTION_STATUSES.find((status) => status === lead.inspection_status) ?? '',
        additional_note: lead.additional_note ?? '',
        insurance_carrier: lead.insurance_carrier ?? '',
        claim_number: lead.claim_number ?? '',
        notes: lead.notes ?? '',
        owner_uuid: lead.owner_uuid ?? '',
        preferred_language: lead.preferred_language === 'es' ? 'es' : 'en',
        latitude: lead.latitude,
        longitude: lead.longitude,
    };
};

const initialValues = valuesFromLead();

const { form, errors, submit, submitAttempts, touch, setFields } = useZodForm({
    initial: initialValues,
    // The lead's stored dates are not re-judged; only a date the operator sets is.
    schema: createLeadFormSchema({
        follow_up_date: initialValues.follow_up_date,
        inspection_date: initialValues.inspection_date,
    }),
});
const invalidate = useLeadAppointmentInvalidator();
const guard = useNavigationGuard(() => form.isDirty);
useUnsavedChangesWarning(() => form.isDirty);
// Each message prints once, under its field; focus lands on the first invalid one.
useFocusFirstInvalid(submitAttempts, errors);

const onSubmit = (): void =>
    submit(() => form.put(`/leads/${lead.uuid}`, { preserveScroll: true, onSuccess: invalidate }));
</script>

<template>
    <Head :title="`Edit ${lead.full_name}`" />
    <PageHeader
        :title="`Edit ${lead.full_name}`"
        :subtitle="`Source: ${lead.source_detail ?? lead.source}. Stage changes are audited separately.`"
    >
        <template #actions>
            <Button as-child variant="outline" size="header" class="gap-2">
                <Link :href="`/leads/${lead.uuid}`">
                    <ArrowLeft class="size-4" aria-hidden="true" />
                    Back to lead
                </Link>
            </Button>
        </template>
    </PageHeader>

    <div class="mx-auto mt-6 flex w-full max-w-4xl flex-col gap-6">
        <form
            class="border-surface-200 bg-surface-0 dark:border-surface-800 dark:bg-surface-900 rounded-xl border p-4 sm:p-6"
            novalidate
            @submit.prevent="onSubmit"
        >
            <LeadForm
                :values="form"
                :errors="errors"
                :options="options"
                mode="edit"
                :google-maps-api-key="googleMapsApiKey"
                @change="setFields"
                @blur="touch"
            />

            <FormActions
                submit-label="Save changes"
                cancel-label="Cancel"
                :loading="form.processing"
                :disabled="form.processing"
                class="mt-8"
                @cancel="router.visit(`/leads/${lead.uuid}`)"
            />
        </form>
    </div>

    <UnsavedChangesDialog :guard="guard" />
</template>
