<script setup lang="ts">
import { computed } from 'vue';
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import CatalogForm from '@/Modules/Catalogs/components/CatalogForm.vue';
import { catalogName, CLAIM_STATUSES as CATALOG } from '@/Modules/Catalogs/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { claimStatus } = defineProps<{
    claimStatus: Modules.ClaimStatuses.Data.ClaimStatusDetailData;
}>();

const title = computed(() => `Edit ${catalogName(CATALOG, claimStatus.data)}`);
</script>

<template>
    <Head :title="title" />
    <PageHeader :title="title" />
    <!-- Keyed: another record must never inherit this one's draft. -->
    <CatalogForm :key="claimStatus.data.uuid" :catalog="CATALOG" :record="claimStatus.data" />
</template>
