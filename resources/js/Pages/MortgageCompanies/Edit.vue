<script setup lang="ts">
import { computed } from 'vue';
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import CatalogForm from '@/Modules/Catalogs/components/CatalogForm.vue';
import { catalogName, MORTGAGE_COMPANIES as CATALOG } from '@/Modules/Catalogs/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { mortgageCompany } = defineProps<{
    mortgageCompany: Modules.MortgageCompanies.Data.MortgageCompanyDetailData;
}>();

const title = computed(() => `Edit ${catalogName(CATALOG, mortgageCompany.data)}`);
</script>

<template>
    <Head :title="title" />
    <PageHeader :title="title" />
    <!-- Keyed: another record must never inherit this one's draft. -->
    <CatalogForm
        :key="mortgageCompany.data.uuid"
        :catalog="CATALOG"
        :record="mortgageCompany.data"
    />
</template>
