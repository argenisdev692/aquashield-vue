<script setup lang="ts">
/** The claims that can be estimated: those with a registered scope sheet. */
import { shallowRef } from 'vue';
import { refDebounced } from '@vueuse/core';
import FilterSelectField from '@/Components/Forms/FilterSelectField.vue';
import { useEstimateClaimSearch } from '../composables/useEstimateOptions';

const {
    selectedLabel = undefined,
    error = undefined,
    disabled = false,
} = defineProps<{
    /** Names the claim the form was opened for, which the search may not list. */
    selectedLabel?: string;
    error?: string;
    disabled?: boolean;
}>();

const model = defineModel<string | null>({ required: true });

const search = shallowRef('');
const { options, searching, failed, retry } = useEstimateClaimSearch(refDebounced(search, 250));

/** Keeps the chosen name once the search no longer lists it. */
const chosenLabel = shallowRef<string>();

const choose = (value: string | null): void => {
    chosenLabel.value = options.value.find((option) => option.value === value)?.label;
    model.value = value;
};
</script>

<template>
    <FilterSelectField
        v-model:search="search"
        :model-value="model"
        name="claim_uuid"
        label="Claim"
        required
        :options="options"
        :selected-label="chosenLabel ?? selectedLabel"
        :error="error"
        :disabled="disabled"
        :loading="searching"
        :failure="failed ? 'The list could not be loaded.' : null"
        placeholder="Choose a claim"
        empty-text="No claim with a registered scope sheet."
        hint="Only claims whose scope sheet is registered are listed."
        @update:model-value="choose"
        @retry="retry"
    />
</template>
