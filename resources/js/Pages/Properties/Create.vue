<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import PropertyForm from '@/Modules/Customers/components/PropertyForm.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { roles, customer, googleMapsApiKey } = defineProps<{
    roles: Shared.Application.DTOs.SelectOptionData[];
    customer: Modules.Customers.Data.LinkOptionData | null;
    googleMapsApiKey: string;
}>();
</script>

<template>
    <Head title="New property" />
    <PageHeader
        title="New property"
        :subtitle="customer ? `For ${customer.label}` : 'Link its customers from its page.'"
    />
    <PropertyForm
        :key="customer?.uuid ?? 'new'"
        :customer="customer"
        :roles="roles"
        :google-maps-api-key="googleMapsApiKey"
    />
</template>
