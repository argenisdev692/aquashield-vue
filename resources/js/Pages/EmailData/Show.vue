<script setup lang="ts">
import { computed } from 'vue';
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import CatalogShow from '@/Modules/Catalogs/components/CatalogShow.vue';
import { catalogName, EMAIL_DATA as CATALOG } from '@/Modules/Catalogs/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { emailRecord, ...abilities } = defineProps<{
    emailRecord: Modules.EmailData.Data.EmailDataDetailData;
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
}>();

const title = computed(() => catalogName(CATALOG, emailRecord.data));
</script>

<template>
    <Head :title="title" />
    <CatalogShow v-bind="abilities" :catalog="CATALOG" :record="emailRecord.data" />
</template>
