<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import CatalogIndex from '@/Modules/Catalogs/components/CatalogIndex.vue';
import { MORTGAGE_COMPANIES as CATALOG } from '@/Modules/Catalogs/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const {
    mortgageCompanies,
    filters,
    errors = undefined,
    ...abilities
} = defineProps<{
    mortgageCompanies: Modules.MortgageCompanies.Data.MortgageCompanyCollectionData;
    filters: Modules.MortgageCompanies.Data.MortgageCompanyFilterData;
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
        :records="mortgageCompanies"
        :filters="filters"
        :errors="errors"
    />
</template>
