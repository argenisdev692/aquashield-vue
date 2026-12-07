<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import PortfolioForm from '@/Modules/Portfolios/components/PortfolioForm.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { projectTypes, statuses } = defineProps<{
    projectTypes: Shared.Application.DTOs.SelectOptionData[];
    statuses: Shared.Application.DTOs.SelectOptionData[];
}>();
</script>

<template>
    <Head title="New portfolio" />
    <PageHeader title="New portfolio" />
    <PortfolioForm :project-types="projectTypes" :statuses="statuses" />
</template>
