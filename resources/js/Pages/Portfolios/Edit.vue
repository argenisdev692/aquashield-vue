<script setup lang="ts">
import { computed } from 'vue';
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import PortfolioForm from '@/Modules/Portfolios/components/PortfolioForm.vue';
import PortfolioGalleryManager from '@/Modules/Portfolios/components/PortfolioGalleryManager.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { portfolio, projectTypes, statuses } = defineProps<{
    portfolio: Modules.Portfolios.Data.PortfolioDetailData;
    projectTypes: Shared.Application.DTOs.SelectOptionData[];
    statuses: Shared.Application.DTOs.SelectOptionData[];
}>();

const title = computed(() => `Edit ${portfolio.data.title}`);
</script>

<template>
    <Head :title="title" />
    <PageHeader :title="title" />
    <!-- Keyed: another portfolio must never inherit this one's draft. -->
    <PortfolioForm
        :key="portfolio.data.uuid"
        :project-types="projectTypes"
        :statuses="statuses"
        :portfolio="portfolio.data"
    />
    <div class="mx-auto mt-6 max-w-5xl pb-6">
        <PortfolioGalleryManager
            :key="portfolio.data.uuid"
            :portfolio-uuid="portfolio.data.uuid"
            :images="portfolio.images"
        />
    </div>
</template>
