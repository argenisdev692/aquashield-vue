<script setup lang="ts">
import { computed } from 'vue';
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import ProjectTypeForm from '@/Modules/Portfolios/components/ProjectTypeForm.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { projectType, serviceCategories } = defineProps<{
    projectType: Modules.Portfolios.Data.ProjectTypeDetailData;
    serviceCategories: Shared.Application.DTOs.SelectOptionData[];
}>();

const title = computed(() => `Edit ${projectType.data.title}`);
</script>

<template>
    <Head :title="title" />
    <PageHeader :title="title" />
    <!-- Keyed: another project type must never inherit this one's draft. -->
    <ProjectTypeForm
        :key="projectType.data.uuid"
        :service-categories="serviceCategories"
        :project-type="projectType.data"
    />
</template>
