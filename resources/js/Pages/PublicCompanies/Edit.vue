<script setup lang="ts">
import { computed } from 'vue';
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import CatalogForm from '@/Modules/Catalogs/components/CatalogForm.vue';
import { catalogName, PUBLIC_COMPANIES as CATALOG } from '@/Modules/Catalogs/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { publicCompany } = defineProps<{
    publicCompany: Modules.PublicCompanies.Data.PublicCompanyDetailData;
}>();

const title = computed(() => `Edit ${catalogName(CATALOG, publicCompany.data)}`);
</script>

<template>
    <Head :title="title" />
    <PageHeader :title="title" />
    <!-- Keyed: another record must never inherit this one's draft. -->
    <CatalogForm :key="publicCompany.data.uuid" :catalog="CATALOG" :record="publicCompany.data" />
</template>
