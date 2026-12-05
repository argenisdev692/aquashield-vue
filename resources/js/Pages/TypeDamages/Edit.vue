<script setup lang="ts">
import { computed } from 'vue';
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import CatalogForm from '@/Modules/Catalogs/components/CatalogForm.vue';
import { catalogName, TYPE_DAMAGES as CATALOG } from '@/Modules/Catalogs/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { typeDamage } = defineProps<{ typeDamage: Modules.TypeDamages.Data.TypeDamageDetailData }>();

const title = computed(() => `Edit ${catalogName(CATALOG, typeDamage.data)}`);
</script>

<template>
    <Head :title="title" />
    <PageHeader :title="title" />
    <!-- Keyed: another record must never inherit this one's draft. -->
    <CatalogForm :key="typeDamage.data.uuid" :catalog="CATALOG" :record="typeDamage.data" />
</template>
