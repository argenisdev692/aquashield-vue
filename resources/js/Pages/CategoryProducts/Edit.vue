<script setup lang="ts">
import { computed } from 'vue';
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import CatalogForm from '@/Modules/Catalogs/components/CatalogForm.vue';
import { catalogName, CATEGORY_PRODUCTS as CATALOG } from '@/Modules/Catalogs/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { categoryProduct } = defineProps<{
    categoryProduct: Modules.Products.Data.CategoryProductDetailData;
}>();

const title = computed(() => `Edit ${catalogName(CATALOG, categoryProduct.data)}`);
</script>

<template>
    <Head :title="title" />
    <PageHeader :title="title" />
    <!-- Keyed: another record must never inherit this one's draft. -->
    <CatalogForm
        :key="categoryProduct.data.uuid"
        :catalog="CATALOG"
        :record="categoryProduct.data"
    />
</template>
