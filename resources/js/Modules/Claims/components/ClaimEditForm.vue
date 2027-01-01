<script setup lang="ts">
/**
 * Edit is one page with the wizard's blocks. The server lets an update change
 * who and where only by picking existing records, and refuses a save over a
 * change the editor has not seen (`updated_at`).
 */
import { computed, reactive, shallowRef, useTemplateRef } from 'vue';
import { router } from '@inertiajs/vue3';
import CheckboxField from '@/Components/Forms/CheckboxField.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import StickyFormBar from '@/Components/Forms/StickyFormBar.vue';
import UnsavedChangesDialog from '@/Components/Forms/UnsavedChangesDialog.vue';
import { useFocusOnRejection, useUnsavedChangesWarning, useZodForm } from '@/lib/forms';
import { writeFailureHandlers } from '@/lib/inertia-errors';
import { useNavigationGuard } from '@/lib/leave-guard';
import { claimUrl, withSaved, type ClaimDetail, OUTLINE_ACCENT } from '../definitions';
import { useClaimCatalog } from '../composables/useClaimCatalog';
import { claimSchema, claimValues, toUpdatePayload, type ClaimFormValues } from '../schemas/claim';
import CatalogAlert from './CatalogAlert.vue';
import ClaimErrorSummary from './ClaimErrorSummary.vue';
import CompanyFields from './CompanyFields.vue';
import CustomerFields from './CustomerFields.vue';
import DamageFields from './DamageFields.vue';
import DetailFields from './DetailFields.vue';
import type { ClaimFormApi } from './formApi';
import PropertyFields from './PropertyFields.vue';

/* Two roots (form and dialog). */
defineOptions({ inheritAttrs: false });

const { claim, canAssign } = defineProps<{ claim: ClaimDetail; canAssign: boolean }>();

// Read once: a refused save refreshes the props, and must not adopt the newer version.
const openedClaim = claim;
const opened = claimValues(openedClaim);
const openedVersion = openedClaim.summary.updated_at;

const submitError = shallowRef<string | null>(null);
const { form, errors, fieldError, nestedErrors, submit, submitAttempts, setField, clearErrors } =
    useZodForm<ClaimFormValues>({
        initial: claimValues(openedClaim),
        schema: claimSchema('review', 'edit'),
    });

const alertsRef = useTemplateRef<HTMLElement>('alerts');

const statuses = reactive(useClaimCatalog('claim-statuses'));
const damageTypes = reactive(useClaimCatalog('type-damages'));
const causes = reactive(useClaimCatalog('causes-of-loss'));
const alliances = reactive(useClaimCatalog('alliance-companies'));

/* A saved choice keeps its name while its list loads, and after it is deleted. */
const { summary } = openedClaim;
const statusOptions = computed(() => withSaved(statuses.options, [summary.claim_status]));
const damageOptions = computed(() => withSaved(damageTypes.options, [summary.type_damage]));
const causeOptions = computed(() => withSaved(causes.options, openedClaim.causes_of_loss));
const allianceOptions = computed(() =>
    withSaved(
        alliances.options,
        openedClaim.alliances.map((row) => row.alliance_company),
    ),
);

useUnsavedChangesWarning(() => form.isDirty);
const guard = useNavigationGuard(() => form.isDirty);
useFocusOnRejection(
    () => form.processing,
    () => alertsRef.value,
);

const api = computed<ClaimFormApi>(() => ({
    data: form,
    errorFor: fieldError,
    setField,
    clearErrors,
    disabled: form.processing,
}));

const onSubmit = (): void => {
    if (form.processing) {
        return;
    }

    submitError.value = null;
    submit(() => {
        const { onHttpException, onNetworkError } = writeFailureHandlers((message) => {
            submitError.value = message;
        }, 'The claim could not be saved. Try again.');

        form.transform((values) => toUpdatePayload(values, opened, openedVersion)).put(
            claimUrl(claim.summary.uuid),
            { preserveScroll: true, preserveState: 'errors', onHttpException, onNetworkError },
        );
    });
};
</script>

<template>
    <form
        class="mt-6 flex w-full flex-col gap-4"
        novalidate
        :inert="form.processing"
        @submit.prevent="onSubmit"
    >
        <div ref="alerts" class="flex flex-col gap-3 empty:hidden">
            <FormAlert :message="submitError" />
            <ClaimErrorSummary
                :errors="errors"
                :nested="nestedErrors"
                :values="form"
                :submit-attempts="submitAttempts"
            />
            <CatalogAlert :catalogs="[statuses, damageTypes, causes, alliances]" />
        </div>

        <CustomerFields :form="api" editing />
        <PropertyFields :form="api" editing />
        <CompanyFields
            :form="api"
            :errors="errors"
            :alliances="allianceOptions"
            :loading="alliances.loading"
        />
        <DetailFields
            :form="api"
            :statuses="statusOptions"
            :damage-types="damageOptions"
            :statuses-loading="statuses.loading"
            :damage-types-loading="damageTypes.loading"
            :can-assign="canAssign"
            :claim-number="claim.summary.claim_internal_id"
            editing
        />
        <DamageFields :form="api" :causes="causeOptions" :loading="causes.loading" />
        <CheckboxField
            name="customer_reviewed"
            label="The customer has reviewed this information"
            :model-value="form.customer_reviewed"
            :disabled="form.processing"
            @update:model-value="(checked) => setField('customer_reviewed', checked)"
        />

        <StickyFormBar
            :summary="claim.summary.customer?.label ?? claim.summary.property.label"
            :is-dirty="form.isDirty"
            :processing="form.processing"
            submit-label="Save changes"
            cancel-label="Cancel"
            :cancel-class="OUTLINE_ACCENT"
            idle-label="Claim loaded"
            idle-tone="neutral"
            @cancel="router.visit(claimUrl(claim.summary.uuid))"
        />
    </form>

    <UnsavedChangesDialog :guard="guard" />
</template>
