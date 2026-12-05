<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import CatalogIndex from '@/Modules/Catalogs/components/CatalogIndex.vue';
import { SERVICE_CATEGORIES as CATALOG } from '@/Modules/Catalogs/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const {
    serviceCategories,
    filters,
    errors = undefined,
    ...abilities
} = defineProps<{
    serviceCategories: Modules.ServiceCategories.Data.ServiceCategoryCollectionData;
    filters: Modules.ServiceCategories.Data.ServiceCategoryFilterData;
    canCreate: boolean;
    canView: boolean;
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
    canBulkDelete: boolean;
    canBulkRestore: boolean;
    errors?: Record<string, string>;
}>();
</script>

<template>
    <Head :title="CATALOG.title" />
    <CatalogIndex
        v-bind="abilities"
        :catalog="CATALOG"
        :records="serviceCategories"
        :filters="filters"
        :errors="errors"
    />
</template>
