<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import CatalogIndex from '@/Modules/Catalogs/components/CatalogIndex.vue';
import { CLAIM_STATUSES as CATALOG } from '@/Modules/Catalogs/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const {
    claimStatuses,
    filters,
    errors = undefined,
    ...abilities
} = defineProps<{
    claimStatuses: Modules.ClaimStatuses.Data.ClaimStatusCollectionData;
    filters: Modules.ClaimStatuses.Data.ClaimStatusFilterData;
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
        :records="claimStatuses"
        :filters="filters"
        :errors="errors"
    />
</template>
