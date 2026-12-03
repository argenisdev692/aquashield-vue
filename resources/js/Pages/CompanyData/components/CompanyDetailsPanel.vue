<script setup lang="ts">
/** Identity, contact and public description. */
import { computed } from 'vue';
import { Building2, Globe2 } from '@lucide/vue';
import FormSection from '@/Components/Forms/FormSection.vue';
import PhoneField from '@/Components/Forms/PhoneField.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import type { FormErrorMap } from '@/lib/forms';
import { isCountryCode } from '@/lib/phone';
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

/* The address country seeds the phone picker; a stored phone still wins. */
const phoneCountry = computed(() => {
    const code = values.country_code.trim().toUpperCase();

    return isCountryCode(code) ? code : undefined;
});
</script>

<template>
    <div class="flex flex-col gap-6">
        <FormSection
            title="Identity"
            description="How the company is named in the workspace, on invoices and in email."
        >
            <template #icon><Building2 class="size-4" /></template>
            <TextField
                label="Contact name"
                hint="The person AquaShield correspondence is addressed to."
                required
                v-bind="bind('name')"
            />
            <TextField
                label="Legal company name"
                hint="Printed on contracts, invoices and public pages."
                required
                v-bind="bind('company_name')"
            />
            <TextField
                label="Contact email"
                type="email"
                hint="Where customer replies and system notices are sent."
                required
                autocomplete="email"
                inputmode="email"
                v-bind="bind('email')"
            />
            <PhoneField
                label="Phone"
                hint="Pick the country, then type the number. It is stored in E.164."
                :country="phoneCountry"
                v-bind="bind('phone')"
            />
        </FormSection>

        <FormSection
            title="Public presence"
            description="The website and the short description customers see first."
            class="border-aq-shell-line/70 border-t pt-6"
        >
            <template #icon><Globe2 class="size-4" /></template>
            <TextField
                label="Website"
                type="url"
                hint="Full URL, including https://."
                placeholder="https://aquashieldrestorationusa.com"
                autocomplete="url"
                inputmode="url"
                v-bind="bind('website')"
            />
            <div class="sm:col-span-2">
                <TextareaField
                    label="Description"
                    hint="A short factual paragraph about the company and its services. It feeds the public company profile and email footers."
                    :rows="4"
                    v-bind="bind('description')"
                />
            </div>
        </FormSection>
    </div>
</template>
