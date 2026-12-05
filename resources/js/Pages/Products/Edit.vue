<script setup lang="ts">
import { computed } from 'vue';
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import ProductForm from '@/Modules/Products/components/ProductForm.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { product, categories } = defineProps<{
    product: Modules.Products.Data.ProductDetailData;
    categories: Shared.Application.DTOs.SelectOptionData[];
}>();

const title = computed(() => `Edit ${product.data.product_name}`);
</script>

<template>
    <Head :title="title" />
    <PageHeader :title="title" />
    <!-- Keyed: another product must never inherit this one's draft. -->
    <ProductForm :key="product.data.uuid" :categories="categories" :product="product.data" />
</template>
