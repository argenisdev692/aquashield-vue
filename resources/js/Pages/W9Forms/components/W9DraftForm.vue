<script setup lang="ts">
/**
 * The fields of a draft W-9, in the order of the IRS form. Every field is optional
 * until signing; the server decides what a signature needs. The stored taxpayer
 * number never reaches the browser, so it is only replaced, never edited.
 */
import { computed, shallowRef, useTemplateRef } from 'vue';
import { router } from '@inertiajs/vue3';
import CheckboxField from '@/Components/Forms/CheckboxField.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import PasswordField from '@/Components/Forms/PasswordField.vue';
import RadioGroupField from '@/Components/Forms/RadioGroupField.vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import StickyFormBar from '@/Components/Forms/StickyFormBar.vue';
import TextField from '@/Components/Forms/TextField.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import UnsavedChangesDialog from '@/Components/Forms/UnsavedChangesDialog.vue';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import {
    useFocusFirstInvalid,
    useFocusOnRejection,
    useUnsavedChangesWarning,
    useZodForm,
} from '@/lib/forms';
import { formFailureHandlers } from '@/lib/inertia-errors';
import { useNavigationGuard } from '@/lib/leave-guard';
import {
    enumOptions,
    LLC_CLASSIFICATIONS,
    TAX_CLASSIFICATION_LABELS,
    TIN_TYPE_LABELS,
} from '@/Modules/TaxDocuments/labels';
import {
    NO_CLASSIFICATION,
    w9DraftForm,
    w9DraftPayload,
    w9DraftSchema,
    type W9DraftForm,
} from '@/Modules/TaxDocuments/schemas/w9Draft';

/* Two roots (form and dialog). */
defineOptions({ inheritAttrs: false });

const { form: draft } = defineProps<{ form: Modules.TaxDocuments.Data.W9FormData }>();

/* One draft per instance: the edit page keys this component by uuid. */
const initial = draft;
const showUrl = `/w9-forms/${initial.uuid}`;

const { form, errors, submit, submitAttempts, touch, setField } = useZodForm<W9DraftForm>({
    initial: w9DraftForm(initial),
    schema: w9DraftSchema(initial.tin_type),
});

useUnsavedChangesWarning(() => form.isDirty);
const guard = useNavigationGuard(() => form.isDirty);

const submitError = shallowRef<string | null>(null);
const alerts = useTemplateRef<HTMLElement>('alerts');
useFocusOnRejection(
    () => form.processing,
    () => alerts.value,
);
// Each message prints once, under its field; focus lands on the first invalid one.
useFocusFirstInvalid(submitAttempts, errors);

const classificationOptions = enumOptions(TAX_CLASSIFICATION_LABELS);
const tinTypeOptions = enumOptions(TIN_TYPE_LABELS);
const llc = computed(() => form.tax_classification === 'llc');
const other = computed(() => form.tax_classification === 'other');

const tinHint = computed(() =>
    initial.masked_tin === null
        ? 'Nine digits. It is stored encrypted and shown masked from now on.'
        : `On file: ${initial.masked_tin}. Leave this empty to keep it, or type the new number to replace it.`,
);

const cancel = (): void => {
    router.visit(showUrl);
};

const onSubmit = (): void => {
    submit(() => {
        submitError.value = null;

        // A 422 fills the fields. Anything else keeps the draft and says why.
        form.transform(w9DraftPayload).put(showUrl, {
            preserveScroll: true,
            preserveState: 'errors' as const,
            ...formFailureHandlers((message) => {
                submitError.value = message;
            }),
        });
    });
};
</script>

<template>
    <form
        class="mx-auto mt-6 flex max-w-5xl flex-col gap-6"
        novalidate
        :inert="form.processing"
        @submit.prevent="onSubmit"
    >
        <div ref="alerts" class="flex flex-col gap-3 empty:hidden">
            <FormAlert :message="submitError" />
        </div>

        <Card>
            <CardHeader>
                <CardTitle>Payee</CardTitle>
                <CardDescription>Lines 1 and 2 of the form.</CardDescription>
            </CardHeader>
            <CardContent class="grid gap-5 lg:grid-cols-2">
                <TextField
                    label="Name"
                    name="name"
                    hint="As shown on the income tax return."
                    maxlength="255"
                    autocomplete="off"
                    autofocus
                    :disabled="form.processing"
                    :model-value="form.name"
                    :error="errors.name"
                    @update:model-value="setField('name', $event)"
                    @blur="touch('name')"
                />
                <TextField
                    label="Business name"
                    name="business_name"
                    hint="Disregarded entity name, if different from the above."
                    maxlength="255"
                    autocomplete="off"
                    :disabled="form.processing"
                    :model-value="form.business_name"
                    :error="errors.business_name"
                    @update:model-value="setField('business_name', $event)"
                    @blur="touch('business_name')"
                />
            </CardContent>
        </Card>

        <Card>
            <CardHeader>
                <CardTitle>Federal tax classification</CardTitle>
                <CardDescription>Lines 3a and 3b of the form.</CardDescription>
            </CardHeader>
            <CardContent class="grid gap-5 lg:grid-cols-2">
                <div class="lg:col-span-2">
                    <RadioGroupField
                        label="Classification"
                        name="tax_classification"
                        :options="classificationOptions"
                        :disabled="form.processing"
                        :model-value="
                            form.tax_classification === NO_CLASSIFICATION
                                ? null
                                : form.tax_classification
                        "
                        :error="errors.tax_classification"
                        @update:model-value="
                            setField('tax_classification', String($event ?? NO_CLASSIFICATION))
                        "
                        @blur="touch('tax_classification')"
                    />
                </div>
                <SelectField
                    v-if="llc"
                    label="LLC tax classification"
                    name="llc_classification"
                    :options="LLC_CLASSIFICATIONS"
                    placeholder="Choose C, S or P"
                    hint="C for a corporation, S for an S corporation, P for a partnership."
                    :disabled="form.processing"
                    :model-value="form.llc_classification === '' ? null : form.llc_classification"
                    :error="errors.llc_classification"
                    @update:model-value="
                        (value) =>
                            setField(
                                'llc_classification',
                                value === 'C' || value === 'S' || value === 'P' ? value : '',
                            )
                    "
                    @blur="touch('llc_classification')"
                />
                <TextField
                    v-if="other"
                    label="Other classification"
                    name="other_classification"
                    maxlength="255"
                    :disabled="form.processing"
                    :model-value="form.other_classification"
                    :error="errors.other_classification"
                    @update:model-value="setField('other_classification', $event)"
                    @blur="touch('other_classification')"
                />
                <div class="lg:col-span-2">
                    <CheckboxField
                        label="Some of the partners, owners or beneficiaries are foreign"
                        name="has_foreign_partners"
                        hint="Only for a partnership, trust or estate (line 3b)."
                        :disabled="form.processing"
                        :model-value="form.has_foreign_partners"
                        :error="errors.has_foreign_partners"
                        @update:model-value="setField('has_foreign_partners', $event)"
                    />
                </div>
            </CardContent>
        </Card>

        <Card>
            <CardHeader>
                <CardTitle>Exemptions</CardTitle>
                <CardDescription>Line 4 of the form. Leave empty if none apply.</CardDescription>
            </CardHeader>
            <CardContent class="grid gap-5 lg:grid-cols-2">
                <TextField
                    label="Exempt payee code"
                    name="exempt_payee_code"
                    maxlength="10"
                    autocomplete="off"
                    :disabled="form.processing"
                    :model-value="form.exempt_payee_code"
                    :error="errors.exempt_payee_code"
                    @update:model-value="setField('exempt_payee_code', $event)"
                    @blur="touch('exempt_payee_code')"
                />
                <TextField
                    label="FATCA exemption code"
                    name="fatca_code"
                    maxlength="10"
                    autocomplete="off"
                    :disabled="form.processing"
                    :model-value="form.fatca_code"
                    :error="errors.fatca_code"
                    @update:model-value="setField('fatca_code', $event)"
                    @blur="touch('fatca_code')"
                />
            </CardContent>
        </Card>

        <Card>
            <CardHeader>
                <CardTitle>Address</CardTitle>
                <CardDescription>Lines 5 and 6 of the form.</CardDescription>
            </CardHeader>
            <CardContent class="grid gap-5 lg:grid-cols-2">
                <TextField
                    label="Street address"
                    name="address"
                    maxlength="255"
                    autocomplete="off"
                    :disabled="form.processing"
                    :model-value="form.address"
                    :error="errors.address"
                    @update:model-value="setField('address', $event)"
                    @blur="touch('address')"
                />
                <TextField
                    label="Apartment, suite or unit"
                    name="address_2"
                    maxlength="255"
                    autocomplete="off"
                    :disabled="form.processing"
                    :model-value="form.address_2"
                    :error="errors.address_2"
                    @update:model-value="setField('address_2', $event)"
                    @blur="touch('address_2')"
                />
                <TextField
                    label="City"
                    name="city"
                    maxlength="255"
                    autocomplete="off"
                    :disabled="form.processing"
                    :model-value="form.city"
                    :error="errors.city"
                    @update:model-value="setField('city', $event)"
                    @blur="touch('city')"
                />
                <div class="grid grid-cols-2 gap-5">
                    <TextField
                        label="State"
                        name="state"
                        maxlength="2"
                        autocapitalize="characters"
                        autocomplete="off"
                        hint="Two letters"
                        :disabled="form.processing"
                        :model-value="form.state"
                        :error="errors.state"
                        @update:model-value="setField('state', $event.toUpperCase())"
                        @blur="touch('state')"
                    />
                    <TextField
                        label="ZIP code"
                        name="zip_code"
                        maxlength="10"
                        inputmode="numeric"
                        autocomplete="off"
                        :disabled="form.processing"
                        :model-value="form.zip_code"
                        :error="errors.zip_code"
                        @update:model-value="setField('zip_code', $event)"
                        @blur="touch('zip_code')"
                    />
                </div>
            </CardContent>
        </Card>

        <Card>
            <CardHeader>
                <CardTitle>Requester</CardTitle>
                <CardDescription>Line 7 and the optional account numbers.</CardDescription>
            </CardHeader>
            <CardContent class="grid gap-5 lg:grid-cols-2">
                <div class="lg:col-span-2">
                    <TextareaField
                        label="Requester's name and address"
                        name="requester_name_address"
                        :rows="3"
                        maxlength="500"
                        :disabled="form.processing"
                        :model-value="form.requester_name_address"
                        :error="errors.requester_name_address"
                        @update:model-value="setField('requester_name_address', $event)"
                        @blur="touch('requester_name_address')"
                    />
                </div>
                <TextField
                    label="Account numbers"
                    name="account_numbers"
                    maxlength="255"
                    autocomplete="off"
                    :disabled="form.processing"
                    :model-value="form.account_numbers"
                    :error="errors.account_numbers"
                    @update:model-value="setField('account_numbers', $event)"
                    @blur="touch('account_numbers')"
                />
            </CardContent>
        </Card>

        <Card>
            <CardHeader>
                <CardTitle>Taxpayer identification number</CardTitle>
                <CardDescription>Part I of the form.</CardDescription>
            </CardHeader>
            <CardContent class="grid gap-5 lg:grid-cols-2">
                <RadioGroupField
                    label="Type of number"
                    name="tin_type"
                    :options="tinTypeOptions"
                    :disabled="form.processing"
                    :model-value="form.tin_type"
                    :error="errors.tin_type"
                    @update:model-value="setField('tin_type', $event === 'ssn' ? 'ssn' : 'ein')"
                    @blur="touch('tin_type')"
                />
                <!--
                    Never prefilled, autofilled or remembered, and hidden while typed (with the
                    kit's show toggle): it is the most sensitive field here.
                -->
                <PasswordField
                    label="Taxpayer number"
                    name="tin"
                    inputmode="numeric"
                    autocomplete="off"
                    spellcheck="false"
                    maxlength="11"
                    :hint="tinHint"
                    :disabled="form.processing"
                    :model-value="form.tin"
                    :error="errors.tin"
                    @update:model-value="setField('tin', $event)"
                    @blur="touch('tin')"
                />
                <div class="lg:col-span-2">
                    <CheckboxField
                        label="The IRS has notified the payee that it is subject to backup withholding"
                        name="backup_withholding"
                        hint="Item 2 of the certification is then crossed out on the signed form."
                        :disabled="form.processing"
                        :model-value="form.backup_withholding"
                        :error="errors.backup_withholding"
                        @update:model-value="setField('backup_withholding', $event)"
                    />
                </div>
            </CardContent>
        </Card>

        <StickyFormBar
            :summary="form.name || `Version ${initial.version}`"
            :is-dirty="form.isDirty"
            :processing="form.processing"
            submit-label="Save draft"
            cancel-label="Cancel"
            idle-label="Draft loaded"
            idle-tone="neutral"
            processing-label="Saving…"
            @cancel="cancel"
        />
    </form>

    <UnsavedChangesDialog :guard="guard" />
</template>
