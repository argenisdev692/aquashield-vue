<script setup lang="ts">
/**
 * A searchable choice from one of the claim's option lists. The server owns the
 * search; `pick` reports the whole option, so the form can keep its label.
 */
import { computed, shallowRef } from 'vue';
import { refDebounced } from '@vueuse/core';
import FilterSelectField from '@/Components/Forms/FilterSelectField.vue';
import { useClaimOptionSearch } from '../composables/useClaimCatalog';
import type { ClaimOptionType } from '../composables/claimRequests';
import type { Option } from '../definitions';

const {
    type,
    label,
    name,
    excluded = [],
    selectedLabel = undefined,
    error = undefined,
    required = false,
    disabled = false,
    placeholder = undefined,
    searchPlaceholder = undefined,
    emptyText = undefined,
} = defineProps<{
    type: ClaimOptionType;
    label: string;
    name: string;
    /** Values already used elsewhere: they are not offered again. */
    excluded?: readonly string[];
    selectedLabel?: string;
    error?: string;
    required?: boolean;
    disabled?: boolean;
    placeholder?: string;
    searchPlaceholder?: string;
    emptyText?: string;
}>();

const model = defineModel<string | null>({ required: true });
const emit = defineEmits<{ pick: [option: Option] }>();

const search = shallowRef('');
const { options, searching, failed, retry } = useClaimOptionSearch(type, refDebounced(search, 250));

const offered = computed(() => options.value.filter((option) => !excluded.includes(option.value)));

const choose = (value: string | null): void => {
    model.value = value;
    const option = options.value.find((candidate) => candidate.value === value);

    if (option !== undefined) {
        emit('pick', option);
    }
};
</script>

<template>
    <FilterSelectField
        v-model:search="search"
        :model-value="model"
        :label="label"
        :name="name"
        :options="offered"
        :selected-label="selectedLabel"
        :error="error"
        :required="required"
        :disabled="disabled"
        :loading="searching"
        :failure="failed ? 'The list could not be loaded.' : null"
        :placeholder="placeholder"
        :search-placeholder="searchPlaceholder"
        :empty-text="emptyText"
        @update:model-value="choose"
        @retry="retry"
    />
</template>
