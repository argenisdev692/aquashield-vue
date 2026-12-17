<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import CustomerForm from '@/Modules/Customers/components/CustomerForm.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });
</script>

<template>
    <Head title="New customer" />
    <PageHeader title="New customer" subtitle="Add their properties from their page." />
    <CustomerForm />
</template>
