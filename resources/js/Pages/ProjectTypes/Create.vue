<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import ProjectTypeForm from '@/Modules/Portfolios/components/ProjectTypeForm.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { serviceCategories } = defineProps<{
    serviceCategories: Shared.Application.DTOs.SelectOptionData[];
}>();
</script>

<template>
    <Head title="New project type" />
    <PageHeader title="New project type" />
    <ProjectTypeForm :service-categories="serviceCategories" />
</template>
