<script setup lang="ts">
/**
 * Create a payee, or rename one. The page mounts it only while open, so each
 * opening starts a fresh form. What a payee is, and what it links to, is fixed
 * once it exists.
 */
import { computed, shallowRef } from 'vue';
import FormDialog from '@/Components/Forms/FormDialog.vue';
import RadioGroupField from '@/Components/Forms/RadioGroupField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import { useZodForm } from '@/lib/forms';
import { formFailureHandlers } from '@/lib/inertia-errors';
import { PAYEE_KIND_LABELS } from '../labels';
import { payeeSchema, type PayeeForm } from '../schemas/taxPayee';

const { payee = undefined } = defineProps<{
    /** Present when renaming. */
    payee?: Modules.TaxDocuments.Data.TaxPayeeRefData;
}>();

const emit = defineEmits<{ close: [] }>();

/* One payee per instance: the page mounts this component only while open. */
const target = payee;
const renaming = target !== undefined;

const failure = shallowRef<string | null>(null);
const failures = formFailureHandlers((message) => {
    failure.value = message;
});

const KIND_HINTS: Record<Modules.TaxDocuments.Enums.PayeeKind, string> = {
    company: 'AquaShield itself, named from the company data. There is only one.',
    vendor: 'A business that AquaShield pays.',
    individual: 'A person that AquaShield pays.',
};

const kindOptions = (['vendor', 'individual', 'company'] as const).map((value) => ({
    value,
    label: PAYEE_KIND_LABELS[value],
    description: KIND_HINTS[value],
}));

const { form, errors, submit, submitAttempts, touch, setField } = useZodForm<PayeeForm>({
    initial: { kind: target?.kind ?? 'vendor', display_name: target?.display_name ?? '' },
    schema: payeeSchema({ renaming }),
});

const named = computed(() => renaming || form.kind !== 'company');

const onSubmit = (): void => {
    failure.value = null;
    submit(() => {
        const options = { preserveScroll: true, onSuccess: () => emit('close'), ...failures };

        if (target !== undefined) {
            form.transform((values) => ({ display_name: values.display_name })).put(
                `/tax-payees/${target.uuid}`,
                options,
            );

            return;
        }

        form.transform((values) =>
            values.kind === 'company' ? { kind: values.kind } : values,
        ).post('/tax-payees', options);
    });
};
</script>

<template>
    <FormDialog
        :open="true"
        :title="renaming ? 'Rename payee' : 'New payee'"
        :description="
            renaming
                ? 'Only the name changes. Its forms and history stay as they are.'
                : 'A payee holds the versions of one W-9.'
        "
        :failure="failure"
        :errors="errors"
        :processing="form.processing"
        :is-dirty="form.isDirty"
        :submit-attempts="submitAttempts"
        :submit-label="renaming ? 'Save name' : 'Create payee'"
        :submit-disabled="renaming && !form.isDirty"
        content-class="sm:max-w-md"
        @update:open="(next) => !next && emit('close')"
        @submit="onSubmit"
    >
        <RadioGroupField
            v-if="!renaming"
            label="Payee"
            name="kind"
            required
            :options="kindOptions"
            :disabled="form.processing"
            :model-value="form.kind"
            :error="errors.kind"
            @update:model-value="
                (value) =>
                    setField(
                        'kind',
                        value === 'company' || value === 'individual' ? value : 'vendor',
                    )
            "
        />
        <TextField
            v-if="named"
            :label="renaming ? 'Name' : 'Payee name'"
            name="display_name"
            required
            maxlength="255"
            autocomplete="off"
            :autofocus="renaming"
            :disabled="form.processing"
            :model-value="form.display_name"
            :error="errors.display_name"
            @update:model-value="setField('display_name', $event)"
            @blur="touch('display_name')"
        />
    </FormDialog>
</template>
