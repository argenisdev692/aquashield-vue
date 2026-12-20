<script setup lang="ts">
/**
 * The six-step intake. One form holds every step, so nothing is lost moving
 * between them; each Continue checks its own step, and the last one sends the
 * whole claim. A field the server refuses brings the person back to its step.
 */
import { computed, nextTick, reactive, shallowRef, useTemplateRef } from 'vue';
import { Link } from '@inertiajs/vue3';
import { ArrowLeft, ArrowRight, Lock } from '@lucide/vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import UnsavedChangesDialog from '@/Components/Forms/UnsavedChangesDialog.vue';
import { Button } from '@/Components/ui/button';
import { useFocusOnRejection, useUnsavedChangesWarning, useZodForm } from '@/lib/forms';
import { writeFailureHandlers } from '@/lib/inertia-errors';
import { useNavigationGuard } from '@/lib/leave-guard';
import { claimUrl, OUTLINE_ACCENT, stepOfField, STEPS, type StepId } from '../definitions';
import { useClaimCatalog } from '../composables/useClaimCatalog';
import { claimSchema, emptyClaim, toCreatePayload, type ClaimFormValues } from '../schemas/claim';
import CatalogAlert from './CatalogAlert.vue';
import ClaimErrorSummary from './ClaimErrorSummary.vue';
import ClaimOverview from './ClaimOverview.vue';
import ClaimStepper from './ClaimStepper.vue';
import CompanyFields from './CompanyFields.vue';
import CustomerFields from './CustomerFields.vue';
import DamageFields from './DamageFields.vue';
import DetailFields from './DetailFields.vue';
import type { ClaimFormApi } from './formApi';
import PropertyFields from './PropertyFields.vue';
import ReviewStep from './ReviewStep.vue';

/* Two roots (form and dialog). */
defineOptions({ inheritAttrs: false });

const { canAssign, googleMapsApiKey = '' } = defineProps<{
    canAssign: boolean;
    googleMapsApiKey?: string;
}>();

const REVIEW = STEPS.length - 1;

const current = shallowRef(0);
const reached = shallowRef(0);
const submitError = shallowRef<string | null>(null);
const step = computed<StepId>(() => (STEPS[current.value] ?? STEPS[0]).id);

const {
    form,
    errors,
    fieldError,
    nestedErrors,
    clientErrors,
    submit,
    submitAttempts,
    setField,
    clearErrors,
} = useZodForm<ClaimFormValues>({
    initial: emptyClaim(),
    // The step on screen decides which rules `submit` runs.
    schema: claimSchema(() => step.value),
});

const headingRef = useTemplateRef<HTMLElement>('heading');
const alertsRef = useTemplateRef<HTMLElement>('alerts');

const statuses = reactive(useClaimCatalog('claim-statuses'));
const damageTypes = reactive(useClaimCatalog('type-damages'));
const causes = reactive(useClaimCatalog('causes-of-loss'));
const alliances = reactive(useClaimCatalog('alliance-companies'));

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

/* A new step starts at its top, for the eyes and for a screen reader. */
const show = (index: number, focus = true): void => {
    if (index === current.value) {
        return;
    }

    current.value = index;

    if (focus) {
        void nextTick(() => headingRef.value?.focus());
    }
};

const open = (index: number): void => {
    // What blocked Continue belongs to the step being left.
    clearErrors(Object.keys(clientErrors.value));
    submitError.value = null;
    show(index);
    reached.value = Math.max(reached.value, index);
};

const stepErrors = computed(() =>
    Object.fromEntries(
        Object.entries(errors.value).filter(
            ([field]) => step.value === 'review' || stepOfField(field) === step.value,
        ),
    ),
);
const failed = computed(() => new Set<StepId>(Object.keys(form.errors).map(stepOfField)));

/** The first step holding one of these fields, or -1. */
const firstStepOf = (fields: readonly string[]): number =>
    STEPS.findIndex(({ id }) => fields.some((field) => stepOfField(field) === id));

/* Review checks every step, and a refused field on a hidden one cannot be reached. */
const openBlockedStep = (): void => {
    const result = claimSchema('review').safeParse(form.data());

    if (result.success) {
        return;
    }

    const first = firstStepOf(result.error.issues.map((issue) => String(issue.path[0])));

    if (first !== -1) {
        // The error summary keeps the focus, not the step's top.
        show(first, false);
    }
};

const send = (): void => {
    submitError.value = null;
    const { onHttpException, onNetworkError } = writeFailureHandlers((message) => {
        submitError.value = message;
    }, 'The claim could not be saved. Try again.');

    form.transform((values) => toCreatePayload(values)).post(claimUrl(), {
        preserveScroll: true,
        preserveState: 'errors',
        onHttpException,
        onNetworkError,
        onError: (refused: Record<string, string>) => {
            const first = firstStepOf(Object.keys(refused));

            if (first !== -1) {
                show(first);
            }
        },
    });
};

const onSubmit = (): void => {
    if (form.processing) {
        return;
    }

    if (current.value === REVIEW) {
        openBlockedStep();
    }

    submit(() => {
        if (current.value === REVIEW) {
            send();
        } else {
            open(current.value + 1);
        }
    });
};

const nameOf = (options: { value: string; label: string }[], value: string): string =>
    options.find((option) => option.value === value)?.label ?? '';

const next = computed(() => STEPS[current.value + 1]);
const submitLabel = computed(() => {
    if (next.value !== undefined) {
        return `Continue to ${next.value.label.toLowerCase()}`;
    }

    return form.processing ? 'Creating…' : 'Create claim';
});

const propertyText = computed(() =>
    form.property_mode === 'existing' ? form.property_label : form.new_property.address,
);
</script>

<template>
    <form class="mt-6" novalidate :inert="form.processing" @submit.prevent="onSubmit">
        <div class="relative flex flex-col gap-6">
            <div ref="heading" tabindex="-1" class="focus:outline-none">
                <!-- From `sm` up it rides beside the page title. -->
                <p
                    role="status"
                    class="bg-surface-0/90 text-surface-900 ring-aq-accent/50 dark:bg-surface-900/90 dark:text-surface-0 ms-auto mb-3 w-fit rounded-full px-5 py-2 text-sm font-semibold ring-1 sm:absolute sm:end-0 sm:-top-18 sm:mb-0"
                >
                    Step {{ current + 1 }} of {{ STEPS.length }}
                    <span class="sr-only">: {{ STEPS[current]?.label }}</span>
                </p>
                <ClaimStepper
                    :steps="STEPS"
                    label="Claim steps"
                    :current="current"
                    :reached="reached"
                    :failed="failed"
                    @select="open"
                />
            </div>

            <div ref="alerts" class="flex flex-col gap-3 empty:hidden">
                <FormAlert :message="submitError" />
                <ClaimErrorSummary
                    :errors="stepErrors"
                    :nested="nestedErrors"
                    :values="form"
                    :submit-attempts="submitAttempts"
                />
                <CatalogAlert :catalogs="[statuses, damageTypes, causes, alliances]" />
            </div>

            <div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
                <div class="min-w-0">
                    <!-- Hidden, not unmounted: pickers keep the names they loaded. -->
                    <CustomerFields v-show="step === 'customer'" :form="api" />
                    <PropertyFields
                        v-show="step === 'property'"
                        :form="api"
                        :google-maps-api-key="googleMapsApiKey"
                    />
                    <CompanyFields
                        v-show="step === 'companies'"
                        :form="api"
                        :errors="errors"
                        :alliances="alliances.options"
                        :loading="alliances.loading"
                    />
                    <DetailFields
                        v-show="step === 'details'"
                        :form="api"
                        :statuses="statuses.options"
                        :damage-types="damageTypes.options"
                        :can-assign="canAssign"
                        :statuses-loading="statuses.loading"
                        :damage-types-loading="damageTypes.loading"
                    />
                    <DamageFields
                        v-show="step === 'damage'"
                        :form="api"
                        :causes="causes.options"
                        :loading="causes.loading"
                    />
                    <ReviewStep
                        v-if="step === 'review'"
                        :form="api"
                        :catalogs="{
                            statuses: statuses.options,
                            damageTypes: damageTypes.options,
                            causes: causes.options,
                            alliances: alliances.options,
                        }"
                        @edit="(id) => open(STEPS.findIndex((candidate) => candidate.id === id))"
                    />
                </div>
                <ClaimOverview
                    :number="form.claim_internal_id"
                    :status="nameOf(statuses.options, form.claim_status_uuid)"
                    :damage-type="nameOf(damageTypes.options, form.type_damage_uuid)"
                    :customer="form.claimant?.label ?? ''"
                    :property="propertyText"
                />
            </div>

            <div class="border-aq-content-line flex flex-wrap items-center gap-3 border-t pt-4">
                <p class="text-surface-600 dark:text-surface-300 flex items-center gap-2 text-sm">
                    <Lock class="size-4" aria-hidden="true" />
                    Your data is secure and encrypted
                </p>
                <div class="ms-auto flex flex-wrap items-center gap-3">
                    <Button as-child variant="ghost" size="lg">
                        <Link :href="claimUrl()">Cancel</Link>
                    </Button>
                    <Button
                        v-if="current > 0"
                        type="button"
                        variant="outline"
                        size="lg"
                        :class="OUTLINE_ACCENT"
                        @click="open(current - 1)"
                    >
                        <ArrowLeft class="size-4" aria-hidden="true" />
                        Back
                    </Button>
                    <Button
                        v-if="current < REVIEW && reached === REVIEW"
                        type="button"
                        variant="outline"
                        size="lg"
                        :class="OUTLINE_ACCENT"
                        @click="submit(() => open(REVIEW))"
                    >
                        Back to review
                    </Button>
                    <Button type="submit" size="lg" :disabled="form.processing">
                        {{ submitLabel }}
                        <ArrowRight class="size-4" aria-hidden="true" />
                    </Button>
                </div>
            </div>
        </div>
    </form>

    <UnsavedChangesDialog :guard="guard" />
</template>
