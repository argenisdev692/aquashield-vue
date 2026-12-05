<script setup lang="ts">
import { computed } from 'vue';
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import CatalogForm from '@/Modules/Catalogs/components/CatalogForm.vue';
import { catalogName, EMAIL_DATA as CATALOG } from '@/Modules/Catalogs/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { emailRecord } = defineProps<{ emailRecord: Modules.EmailData.Data.EmailDataDetailData }>();

const title = computed(() => `Edit ${catalogName(CATALOG, emailRecord.data)}`);
</script>

<template>
    <Head :title="title" />
    <PageHeader :title="title" />
    <!-- Keyed: another record must never inherit this one's draft. -->
    <CatalogForm :key="emailRecord.data.uuid" :catalog="CATALOG" :record="emailRecord.data" />
</template>
