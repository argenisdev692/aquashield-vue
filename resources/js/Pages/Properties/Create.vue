<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import PropertyForm from '@/Modules/Customers/components/PropertyForm.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { initialCustomer, googleMapsApiKey, canCreateCustomer } = defineProps<{
    /** The customer the form was started from: the first owner. */
    initialCustomer: Shared.Application.DTOs.SelectOptionData | null;
    googleMapsApiKey: string;
    canCreateCustomer: boolean;
}>();
</script>

<template>
    <Head title="New property" />
    <PageHeader
        title="New property"
        :subtitle="
            initialCustomer ? `For ${initialCustomer.label}` : 'The address and who signs for it.'
        "
    />
    <PropertyForm
        :key="initialCustomer?.value ?? 'new'"
        :initial-customer="initialCustomer"
        :google-maps-api-key="googleMapsApiKey"
        :can-create-customer="canCreateCustomer"
    />
</template>
