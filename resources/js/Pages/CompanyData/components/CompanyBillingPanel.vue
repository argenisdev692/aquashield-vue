<script setup lang="ts">
/** Fiscal identity, bank details and invoice defaults, as printed on invoices. */
import { FileText, Fingerprint, Landmark } from '@lucide/vue';
import FormSection from '@/Components/Forms/FormSection.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import type { FormErrorMap } from '@/lib/forms';
import { profileFieldBinder } from '@/Modules/CompanyData/profileFieldBinder';
import type { CompanyProfileForm } from '@/Modules/CompanyData/schemas/companyProfile';

const { values, errors, readOnly } = defineProps<{
    values: CompanyProfileForm;
    errors: FormErrorMap;
    readOnly: boolean;
}>();

const emit = defineEmits<{
    change: [patch: Partial<CompanyProfileForm>];
    blur: [field: keyof CompanyProfileForm];
}>();

const bind = profileFieldBinder(
    () => ({ values, errors, readOnly }),
    (patch) => emit('change', patch),
    (field) => emit('blur', field),
);
</script>

<template>
    <div class="flex flex-col gap-6">
        <FormSection
            title="Fiscal identity"
            description="Tax identifiers that appear on invoices and receipts."
        >
            <template #icon><Fingerprint class="size-4" /></template>
            <TextField
                label="NIF / NIPC"
                hint="Company tax number, up to 20 characters."
                maxlength="20"
                v-bind="bind('nif_nipc')"
            />
            <TextField
                label="NIE"
                hint="Foreigner identification number, when applicable."
                maxlength="20"
                v-bind="bind('nie')"
            />
        </FormSection>

        <FormSection
            title="Bank details"
            description="Used on invoices so customers can pay by transfer."
            class="border-aq-shell-line/70 border-t pt-6"
        >
            <template #icon><Landmark class="size-4" /></template>
            <TextField
                label="Beneficiary"
                hint="The account holder exactly as the bank knows it."
                maxlength="255"
                v-bind="bind('bank_beneficiary')"
            />
            <TextField
                label="Bank name"
                hint="The institution, not the branch."
                maxlength="255"
                v-bind="bind('bank_name')"
            />
            <TextField
                label="IBAN"
                hint="Up to 34 characters, no spaces required."
                maxlength="34"
                autocomplete="off"
                v-bind="bind('bank_iban')"
            />
            <TextField
                label="BIC / SWIFT"
                hint="8 or 11 characters."
                maxlength="11"
                autocomplete="off"
                v-bind="bind('bank_bic')"
            />
        </FormSection>

        <FormSection
            title="Invoice defaults"
            description="Standing notes printed at the bottom of every invoice."
            class="border-aq-shell-line/70 border-t pt-6"
            :columns="1"
        >
            <template #icon><FileText class="size-4" /></template>
            <TextareaField
                label="Invoice notes"
                hint="Payment terms, thank-you line or legal note. Leave empty to print nothing."
                :rows="4"
                v-bind="bind('invoice_notes')"
            />
        </FormSection>
    </div>
</template>
