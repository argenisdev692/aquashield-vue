<script setup lang="ts">
import { computed } from 'vue';
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import CatalogForm from '@/Modules/Catalogs/components/CatalogForm.vue';
import { catalogName, CAUSE_OF_LOSSES as CATALOG } from '@/Modules/Catalogs/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { causeOfLoss } = defineProps<{
    causeOfLoss: Modules.CauseOfLosses.Data.CauseOfLossDetailData;
}>();

const title = computed(() => `Edit ${catalogName(CATALOG, causeOfLoss.data)}`);
</script>

<template>
    <Head :title="title" />
    <PageHeader :title="title" />
    <!-- Keyed: another record must never inherit this one's draft. -->
    <CatalogForm :key="causeOfLoss.data.uuid" :catalog="CATALOG" :record="causeOfLoss.data" />
</template>
