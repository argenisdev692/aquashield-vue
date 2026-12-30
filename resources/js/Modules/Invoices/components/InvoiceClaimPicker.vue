<script setup lang="ts">
/** The claims that can be billed: those with an approved estimate. */
import { shallowRef } from 'vue';
import { refDebounced } from '@vueuse/core';
import FilterSelectField from '@/Components/Forms/FilterSelectField.vue';
import { useInvoiceClaimSearch } from '../composables/useInvoiceClaimSearch';

const { claim, disabled = false } = defineProps<{
    /** The claim being billed; choosing another one is a visit, so it is never local state. */
    claim: Shared.Application.DTOs.SelectOptionData | null;
    disabled?: boolean;
}>();
const emit = defineEmits<{ choose: [claimUuid: string] }>();

const search = shallowRef('');
const { options, searching, failed, retry } = useInvoiceClaimSearch(refDebounced(search, 250));

const choose = (value: string | null): void => {
    if (value !== null && value !== claim?.value) {
        emit('choose', value);
    }
};
</script>

<template>
    <FilterSelectField
        v-model:search="search"
        :model-value="claim?.value ?? null"
        name="claim_uuid"
        label="Claim"
        required
        :options="options"
        :selected-label="claim?.label"
        :disabled="disabled"
        :loading="searching"
        :failure="failed ? 'The list could not be loaded.' : null"
        placeholder="Choose a claim"
        empty-text="No claim with an approved estimate."
        hint="Only claims with an approved estimate are listed."
        @update:model-value="choose"
        @retry="retry"
    />
</template>
