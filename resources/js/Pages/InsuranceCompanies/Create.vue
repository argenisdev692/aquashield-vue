<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import CatalogForm from '@/Modules/Catalogs/components/CatalogForm.vue';
import { INSURANCE_COMPANIES as CATALOG } from '@/Modules/Catalogs/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const title = `New ${CATALOG.singular}`;
</script>

<template>
    <Head :title="title" />
    <PageHeader :title="title" />
    <CatalogForm :catalog="CATALOG" />
</template>
