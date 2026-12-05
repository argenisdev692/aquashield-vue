<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import CatalogIndex from '@/Modules/Catalogs/components/CatalogIndex.vue';
import { PUBLIC_COMPANIES as CATALOG } from '@/Modules/Catalogs/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const {
    publicCompanies,
    filters,
    errors = undefined,
    ...abilities
} = defineProps<{
    publicCompanies: Modules.PublicCompanies.Data.PublicCompanyCollectionData;
    filters: Modules.PublicCompanies.Data.PublicCompanyFilterData;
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
        :records="publicCompanies"
        :filters="filters"
        :errors="errors"
    />
</template>
