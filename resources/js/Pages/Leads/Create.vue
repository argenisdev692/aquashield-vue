<script setup lang="ts">
/**
 * Internal lead entry for the phone call, the referral and the walk-in. The
 * server stamps the source as `manual`, so the form cannot claim a campaign.
 */
import { Head, Link, router } from '@inertiajs/vue3';
import { ArrowLeft } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import FormActions from '@/Components/Forms/FormActions.vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import UnsavedChangesDialog from '@/Components/Forms/UnsavedChangesDialog.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { useUnsavedChangesWarning, useZodForm } from '@/lib/forms';
import { useNavigationGuard } from '@/lib/leave-guard';
import LeadForm, { type LeadFormOptions } from '@/Modules/LeadAppointment/components/LeadForm.vue';
import { useLeadAppointmentInvalidator } from '@/Modules/LeadAppointment/composables/useLeadAppointmentInvalidator';
import { emptyLeadFormValues, leadFormSchema } from '@/Modules/LeadAppointment/schemas/lead';

defineOptions({ layout: AppLayout, inheritAttrs: false });

defineProps<{ options: LeadFormOptions; googleMapsApiKey: string }>();

const { form, errors, submit, submitAttempts, touch, setFields } = useZodForm({
    initial: { ...emptyLeadFormValues },
    schema: leadFormSchema,
});
const invalidate = useLeadAppointmentInvalidator();
const guard = useNavigationGuard(() => form.isDirty);
useUnsavedChangesWarning(() => form.isDirty);

const onSubmit = (): void =>
    submit(() => form.post('/leads', { preserveScroll: true, onSuccess: invalidate }));
</script>

<template>
    <Head title="New lead" />
    <PageHeader
        title="New lead"
        subtitle="Log a lead the office took by phone, referral or walk-in."
    >
        <template #actions>
            <Button as-child variant="outline" size="header" class="gap-2">
                <Link href="/leads">
                    <ArrowLeft class="size-4" aria-hidden="true" />
                    Back to leads
                </Link>
            </Button>
        </template>
    </PageHeader>

    <div class="mx-auto mt-6 flex w-full max-w-4xl flex-col gap-6">
        <FormErrorSummary :errors="errors" :submit-attempts="submitAttempts" />

        <form
            class="border-surface-200 bg-surface-0 dark:border-surface-800 dark:bg-surface-900 rounded-xl border p-4 sm:p-6"
            novalidate
            @submit.prevent="onSubmit"
        >
            <LeadForm
                :values="form"
                :errors="errors"
                :options="options"
                mode="create"
                :google-maps-api-key="googleMapsApiKey"
                :show-company="false"
                @change="setFields"
                @blur="touch"
            />

            <FormActions
                submit-label="Create lead"
                cancel-label="Cancel"
                :loading="form.processing"
                :disabled="form.processing"
                class="mt-8"
                @cancel="router.visit('/leads')"
            />
        </form>
    </div>

    <UnsavedChangesDialog :guard="guard" />
</template>
