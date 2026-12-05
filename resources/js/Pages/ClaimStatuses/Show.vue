<script setup lang="ts">
import { computed } from 'vue';
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import CatalogShow from '@/Modules/Catalogs/components/CatalogShow.vue';
import { catalogName, CLAIM_STATUSES as CATALOG } from '@/Modules/Catalogs/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { claimStatus, ...abilities } = defineProps<{
    claimStatus: Modules.ClaimStatuses.Data.ClaimStatusDetailData;
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
}>();

const title = computed(() => catalogName(CATALOG, claimStatus.data));
</script>

<template>
    <Head :title="title" />
    <CatalogShow v-bind="abilities" :catalog="CATALOG" :record="claimStatus.data" />
</template>
