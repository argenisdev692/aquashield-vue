<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import ProductForm from '@/Modules/Products/components/ProductForm.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { categories } = defineProps<{ categories: Shared.Application.DTOs.SelectOptionData[] }>();
</script>

<template>
    <Head title="New product" />
    <PageHeader title="New product" />
    <ProductForm :categories="categories" />
</template>
