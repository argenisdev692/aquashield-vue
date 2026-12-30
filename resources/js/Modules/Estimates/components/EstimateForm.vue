<script setup lang="ts">
/** The draft form: a new estimate, a supplement, or an edit of a draft. */
import { computed, shallowRef, useTemplateRef } from 'vue';
import { router } from '@inertiajs/vue3';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import StickyFormBar from '@/Components/Forms/StickyFormBar.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import UnsavedChangesDialog from '@/Components/Forms/UnsavedChangesDialog.vue';
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/ui/card';
import {
    useFocusOnRejection,
    useUnsavedChangesWarning,
    useZodForm,
    type FormErrorMap,
} from '@/lib/forms';
import { formFailureHandlers } from '@/lib/inertia-errors';
import { useNavigationGuard } from '@/lib/leave-guard';
import {
    estimateUrl,
    moneyFromCents,
    TYPE_OPTIONS,
    typeLabel,
    type EstimateDetail,
} from '../definitions';
import {
    estimateForm,
    estimatePayload,
    estimateSchema,
    type EstimateFormData,
} from '../schemas/estimate';
import { previewTotals } from '../schemas/totals';
import EstimateClaimPicker from './EstimateClaimPicker.vue';
import EstimateLines from './EstimateLines.vue';
import TotalsSummary, { type TotalsRow } from './TotalsSummary.vue';

/* Two roots (form and dialog). */
defineOptions({ inheritAttrs: false });

const {
    estimate = undefined,
    parent = null,
    claim = null,
} = defineProps<{
    /** The draft being edited. */
    estimate?: EstimateDetail;
    /** The approved estimate being supplemented. */
    parent?: EstimateDetail | null;
    /** A claim chosen before the form opened. */
    claim?: Shared.Application.DTOs.SelectOptionData | null;
}>();

const LABELS: Record<string, string> = {
    claim_uuid: 'Claim',
    type: 'Type',
    notes: 'Note to the customer',
    overhead_percent: 'Overhead',
    profit_percent: 'Profit',
    tax_percent: 'Tax',
    deductible: 'Deductible',
    items: 'Lines',
    parent_uuid: 'Original estimate',
    status: 'Status',
    updated_at: 'Estimate',
};

const LINE_LABELS: Record<string, string> = {
    section: 'section',
    name: 'item',
    description: 'description',
    unit: 'unit',
    quantity: 'quantity',
    unit_price: 'unit price',
    depreciation: 'depreciation',
    product_uuid: 'product',
};

/** "items.2.unit_price" reads as "Line 3 unit price". */
const labelOf = (key: string): string => {
    const [root, index, field] = key.split('.');

    return root === 'items' && field !== undefined
        ? `Line ${Number(index) + 1} ${LINE_LABELS[field] ?? field}`
        : (LABELS[key] ?? key);
};

/*
 * Read once; the pages key this component. A refused save refreshes the props,
 * and must neither adopt the newer version nor drop what was typed.
 */
const draft = estimate;
const original = parent;
const editing = draft !== undefined;
const supplement = original !== null || (draft?.summary.parent_uuid ?? null) !== null;
/** The claim of a draft or a supplement is shown, not picked. */
const fixed = draft?.summary ?? original?.summary;

const {
    form,
    errors,
    nestedErrors,
    fieldError,
    submit,
    submitAttempts,
    touch,
    setField,
    setFieldAt,
} = useZodForm<EstimateFormData>({
    initial: estimateForm({ estimate: draft, parent: original, claimUuid: claim?.value }),
    schema: estimateSchema,
});

useUnsavedChangesWarning(() => form.isDirty);
const guard = useNavigationGuard(() => form.isDirty);

const submitError = shallowRef<string | null>(null);
const alerts = useTemplateRef<HTMLElement>('alerts');
useFocusOnRejection(
    () => form.processing,
    () => alerts.value,
);

/** A line's own message replaces the general "Lines" one. */
const summaryErrors = computed<FormErrorMap>(() => {
    const { items, ...rest } = errors.value;
    const nested = nestedErrors.value;

    return {
        ...rest,
        ...(items !== undefined && Object.keys(nested).length === 0 && { items }),
        ...nested,
    };
});
const summaryLabels = computed(() =>
    Object.fromEntries(Object.keys(summaryErrors.value).map((key) => [key, labelOf(key)])),
);

const totals = computed(() => previewTotals(form.items, form));
const totalRows = computed<TotalsRow[]>(() => [
    { label: 'Subtotal', value: moneyFromCents(totals.value.subtotal) },
    { label: 'Overhead', value: moneyFromCents(totals.value.overhead) },
    { label: 'Profit', value: moneyFromCents(totals.value.profit) },
    { label: 'Tax', value: moneyFromCents(totals.value.tax) },
    { label: 'Replacement cost', value: moneyFromCents(totals.value.total), strong: true },
    { label: 'Depreciation', value: moneyFromCents(totals.value.depreciation) },
    { label: 'Deductible', value: moneyFromCents(totals.value.deductible) },
    { label: 'Net claim', value: moneyFromCents(totals.value.net), strong: true },
]);
const summary = computed(
    () =>
        `${form.items.length} ${form.items.length === 1 ? 'line' : 'lines'} · ${moneyFromCents(totals.value.total)}`,
);

type AmountKey = 'overhead_percent' | 'profit_percent' | 'tax_percent' | 'deductible';

const amount = (key: AmountKey) => ({
    name: key,
    modelValue: form[key],
    error: errors.value[key],
    disabled: form.processing,
    inputmode: 'decimal' as const,
    onBlur: () => touch(key),
    'onUpdate:modelValue': (value: string) => setField(key, value),
});

const changeLines = (items: EstimateFormData['items'], changed?: readonly string[]): void => {
    if (changed === undefined) {
        setField('items', items);

        return;
    }

    setFieldAt('items', items, changed);
};

const onSubmit = (): void => {
    submit(() => {
        submitError.value = null;

        // A 422 fills the fields. Anything else keeps the draft and says why.
        const options = {
            preserveScroll: true,
            preserveState: 'errors' as const,
            ...formFailureHandlers((message) => {
                submitError.value = message;
            }),
        };
        const request = form.transform((data) =>
            estimatePayload(data, { estimate: draft, parentUuid: original?.summary.uuid }),
        );

        if (draft === undefined) {
            request.post(estimateUrl(), options);

            return;
        }

        request.put(estimateUrl(draft.summary.uuid), options);
    });
};
</script>

<template>
    <form
        class="mt-6 flex w-full flex-col gap-6"
        novalidate
        :inert="form.processing"
        @submit.prevent="onSubmit"
    >
        <div ref="alerts" class="flex flex-col gap-3 empty:hidden">
            <FormAlert :message="submitError" />
            <FormErrorSummary
                :errors="summaryErrors"
                :labels="summaryLabels"
                :submit-attempts="submitAttempts"
            />
        </div>

        <Card>
            <CardHeader>
                <CardTitle>Estimate</CardTitle>
            </CardHeader>
            <CardContent class="grid gap-5 lg:grid-cols-2">
                <EstimateClaimPicker
                    v-if="fixed === undefined"
                    :model-value="form.claim_uuid || null"
                    :selected-label="claim?.label"
                    :error="errors.claim_uuid"
                    :disabled="form.processing"
                    @update:model-value="setField('claim_uuid', $event ?? '')"
                />
                <div v-else class="text-sm">
                    <p class="text-surface-600 dark:text-surface-300">Claim</p>
                    <p class="font-semibold wrap-anywhere">
                        {{ fixed.claim_reference }} · {{ fixed.property_address }}
                    </p>
                </div>
                <div v-if="supplement" class="text-sm">
                    <p class="text-surface-600 dark:text-surface-300">Type</p>
                    <p class="font-semibold">{{ typeLabel(form.type) }} supplement</p>
                </div>
                <SelectField
                    v-else
                    name="type"
                    label="Type"
                    placeholder="Choose a type"
                    required
                    :options="TYPE_OPTIONS"
                    :model-value="form.type || null"
                    :error="errors.type"
                    :disabled="form.processing"
                    @update:model-value="setField('type', String($event ?? ''))"
                    @blur="touch('type')"
                />
            </CardContent>
        </Card>

        <Card>
            <CardHeader>
                <CardTitle>Lines</CardTitle>
            </CardHeader>
            <CardContent>
                <EstimateLines
                    :lines="form.items"
                    :error-for="fieldError"
                    :disabled="form.processing"
                    @change="changeLines"
                />
            </CardContent>
        </Card>

        <Card>
            <CardHeader>
                <CardTitle>Totals</CardTitle>
            </CardHeader>
            <CardContent class="flex flex-col gap-5">
                <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                    <TextField v-bind="amount('overhead_percent')" label="Overhead %" />
                    <TextField v-bind="amount('profit_percent')" label="Profit %" />
                    <TextField
                        v-bind="amount('tax_percent')"
                        label="Tax %"
                        hint="Taxable lines only."
                    />
                    <TextField
                        v-if="!supplement"
                        v-bind="amount('deductible')"
                        label="Deductible"
                    />
                </div>
                <TextareaField
                    name="notes"
                    label="Note to the customer"
                    :rows="3"
                    maxlength="5000"
                    :model-value="form.notes"
                    :error="errors.notes"
                    :disabled="form.processing"
                    @update:model-value="setField('notes', $event)"
                    @blur="touch('notes')"
                />
                <TotalsSummary :rows="totalRows" />
            </CardContent>
        </Card>

        <StickyFormBar
            :summary="summary"
            :is-dirty="form.isDirty"
            :processing="form.processing"
            :submit-label="editing ? 'Save changes' : 'Create estimate'"
            cancel-label="Cancel"
            :idle-label="editing ? 'Draft loaded' : 'New draft'"
            idle-tone="neutral"
            :processing-label="editing ? 'Saving…' : 'Creating…'"
            @cancel="router.visit(estimateUrl(fixed?.uuid))"
        />
    </form>

    <UnsavedChangesDialog :guard="guard" />
</template>
