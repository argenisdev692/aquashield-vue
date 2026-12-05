<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import CatalogIndex from '@/Modules/Catalogs/components/CatalogIndex.vue';
import { CAUSE_OF_LOSSES as CATALOG } from '@/Modules/Catalogs/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const {
    causeOfLosses,
    filters,
    errors = undefined,
    ...abilities
} = defineProps<{
    causeOfLosses: Modules.CauseOfLosses.Data.CauseOfLossCollectionData;
    filters: Modules.CauseOfLosses.Data.CauseOfLossFilterData;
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
        :records="causeOfLosses"
        :filters="filters"
        :errors="errors"
    />
</template>
