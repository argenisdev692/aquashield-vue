<script setup lang="ts">
import { computed } from 'vue';
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import PropertyForm from '@/Modules/Customers/components/PropertyForm.vue';
import { fullAddress } from '@/Modules/Customers/contact';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { property, googleMapsApiKey } = defineProps<{
    property: Modules.Customers.Data.PropertyData;
    googleMapsApiKey: string;
}>();

const address = computed(() => fullAddress(property));
</script>

<template>
    <Head :title="`Edit ${property.address}`" />
    <PageHeader title="Edit property" :subtitle="address" />
    <PropertyForm
        :key="property.uuid"
        :property="property"
        :google-maps-api-key="googleMapsApiKey"
    />
</template>
