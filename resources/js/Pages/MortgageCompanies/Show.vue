<script setup lang="ts">
import { computed } from 'vue';
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import CatalogShow from '@/Modules/Catalogs/components/CatalogShow.vue';
import { catalogName, MORTGAGE_COMPANIES as CATALOG } from '@/Modules/Catalogs/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { mortgageCompany, ...abilities } = defineProps<{
    mortgageCompany: Modules.MortgageCompanies.Data.MortgageCompanyDetailData;
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
}>();

const title = computed(() => catalogName(CATALOG, mortgageCompany.data));
</script>

<template>
    <Head :title="title" />
    <CatalogShow v-bind="abilities" :catalog="CATALOG" :record="mortgageCompany.data" />
</template>
