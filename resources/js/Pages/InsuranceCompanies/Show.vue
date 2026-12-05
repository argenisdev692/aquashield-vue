<script setup lang="ts">
import { computed } from 'vue';
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import CatalogShow from '@/Modules/Catalogs/components/CatalogShow.vue';
import { catalogName, INSURANCE_COMPANIES as CATALOG } from '@/Modules/Catalogs/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { company, ...abilities } = defineProps<{
    company: Modules.InsuranceCompanies.Data.InsuranceCompanyDetailData;
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
}>();

const title = computed(() => catalogName(CATALOG, company.data));
</script>

<template>
    <Head :title="title" />
    <CatalogShow v-bind="abilities" :catalog="CATALOG" :record="company.data" />
</template>
