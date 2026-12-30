<script setup lang="ts">
/** Adds a price list entry as a line; nothing stays chosen in the field itself. */
import { computed, shallowRef } from 'vue';
import { refDebounced } from '@vueuse/core';
import FilterSelectField from '@/Components/Forms/FilterSelectField.vue';
import { useEstimateProductSearch } from '../composables/useEstimateOptions';
import { money } from '../definitions';

type Product = Modules.Estimates.Data.EstimateProductOptionData;

const { disabled = false, finalFocus = undefined } = defineProps<{
    disabled?: boolean;
    /** Where focus goes once the list closes; null keeps the field. */
    finalFocus?: () => HTMLElement | null;
}>();
const emit = defineEmits<{ pick: [product: Product] }>();

const search = shallowRef('');
const {
    options: products,
    searching,
    failed,
    retry,
} = useEstimateProductSearch(refDebounced(search, 250));

const options = computed(() =>
    products.value.map((product) => ({
        value: product.uuid,
        label: product.price === null ? product.name : `${product.name} · ${money(product.price)}`,
    })),
);

const choose = (uuid: string | null): void => {
    const product = products.value.find((candidate) => candidate.uuid === uuid);

    if (product !== undefined) {
        emit('pick', product);
    }
};
</script>

<template>
    <FilterSelectField
        v-model:search="search"
        :model-value="null"
        name="price_list"
        label="Add from the price list"
        :options="options"
        :disabled="disabled"
        :loading="searching"
        :failure="failed ? 'The list could not be loaded.' : null"
        :final-focus="finalFocus"
        placeholder="Search products…"
        empty-text="No products found."
        @update:model-value="choose"
        @retry="retry"
    />
</template>
