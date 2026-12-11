<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import PageHeader from '@/Components/PageHeader.vue';
import AppLayout from '@/layouts/AppLayout.vue';
import EsxFileForm from '@/Modules/EsxFiles/components/EsxFileForm.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });
</script>

<template>
    <Head title="Upload ESX file" />
    <PageHeader title="Upload ESX file" />
    <EsxFileForm />
</template>
