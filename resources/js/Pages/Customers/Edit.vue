<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import CustomerForm from '@/Modules/Customers/components/CustomerForm.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { customer } = defineProps<{ customer: Modules.Customers.Data.CustomerData }>();
</script>

<template>
    <Head :title="`Edit ${customer.full_name}`" />
    <PageHeader title="Edit customer" :subtitle="customer.full_name" />
    <CustomerForm :key="customer.uuid" :customer="customer" />
</template>
