<script setup lang="ts">
/**
 * The claim form's error summary, on create and on edit: a nested field is
 * named in words, and its link focuses the control that holds it.
 */
import { computed } from 'vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import { focusFieldByName, type FormErrorMap } from '@/lib/forms';
import { errorTarget, SIGNER_ROLES } from '../definitions';
import { filledSigners, type ClaimFormValues } from '../schemas/claim';

const { errors, nested, values, submitAttempts } = defineProps<{
    errors: FormErrorMap;
    /** The schema's issues by full path; `errors` only has their first part. */
    nested: FormErrorMap;
    values: ClaimFormValues;
    submitAttempts: number;
}>();

const parentOf = (path: string): string => path.split('.')[0] ?? path;

/* List the fields themselves, not the block they are filed under. */
const listed = computed<FormErrorMap>(() => {
    const inner = Object.entries(nested).filter(([path]) => parentOf(path) in errors);
    const blocks = new Set(inner.map(([path]) => parentOf(path)));

    return Object.fromEntries([
        ...Object.entries(errors).filter(([field]) => !blocks.has(field)),
        ...inner,
    ]);
});

const signers = computed(() =>
    filledSigners(values).flatMap(({ role }) =>
        SIGNER_ROLES.filter((place) => place.value === role),
    ),
);

const labels = computed(() =>
    Object.fromEntries(
        Object.keys(listed.value).map((field) => [field, errorTarget(field, signers.value).label]),
    ),
);

const focusField = (field: string): void => {
    focusFieldByName(errorTarget(field, signers.value).control);
};
</script>

<template>
    <FormErrorSummary
        :errors="listed"
        :labels="labels"
        :submit-attempts="submitAttempts"
        :on-field-focus="focusField"
    />
</template>
