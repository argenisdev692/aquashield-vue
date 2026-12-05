<script setup lang="ts">
import { computed } from 'vue';
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import CatalogForm from '@/Modules/Catalogs/components/CatalogForm.vue';
import { catalogName, SERVICE_CATEGORIES as CATALOG } from '@/Modules/Catalogs/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { serviceCategory } = defineProps<{
    serviceCategory: Modules.ServiceCategories.Data.ServiceCategoryDetailData;
}>();

const title = computed(() => `Edit ${catalogName(CATALOG, serviceCategory.data)}`);
</script>

<template>
    <Head :title="title" />
    <PageHeader :title="title" />
    <!-- Keyed: another record must never inherit this one's draft. -->
    <CatalogForm
        :key="serviceCategory.data.uuid"
        :catalog="CATALOG"
        :record="serviceCategory.data"
    />
</template>
