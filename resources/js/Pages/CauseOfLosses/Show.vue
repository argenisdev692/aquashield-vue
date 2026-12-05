<script setup lang="ts">
import { computed } from 'vue';
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import CatalogShow from '@/Modules/Catalogs/components/CatalogShow.vue';
import { catalogName, CAUSE_OF_LOSSES as CATALOG } from '@/Modules/Catalogs/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { causeOfLoss, ...abilities } = defineProps<{
    causeOfLoss: Modules.CauseOfLosses.Data.CauseOfLossDetailData;
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
}>();

const title = computed(() => catalogName(CATALOG, causeOfLoss.data));
</script>

<template>
    <Head :title="title" />
    <CatalogShow v-bind="abilities" :catalog="CATALOG" :record="causeOfLoss.data" />
</template>
