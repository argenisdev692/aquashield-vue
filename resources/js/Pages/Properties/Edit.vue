<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import PropertyForm from '@/Modules/Customers/components/PropertyForm.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { property, googleMapsApiKey } = defineProps<{
    property: Modules.Customers.Data.PropertyDetailData;
    googleMapsApiKey: string;
}>();
</script>

<template>
    <Head :title="`Edit ${property.data.address}`" />
    <PageHeader title="Edit property" :subtitle="property.data.full_address" />
    <PropertyForm
        :key="property.data.uuid"
        :property="property.data"
        :google-maps-api-key="googleMapsApiKey"
    />
</template>
