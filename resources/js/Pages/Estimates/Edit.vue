<script setup lang="ts">
import { computed } from 'vue';
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import Breadcrumb from '@/Components/Breadcrumb.vue';
import PageHeader from '@/Components/PageHeader.vue';
import EstimateForm from '@/Modules/Estimates/components/EstimateForm.vue';
import { estimateUrl, type EstimateDetail } from '@/Modules/Estimates/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { estimate } = defineProps<{ estimate: EstimateDetail }>();

const title = computed(() => `Edit estimate ${estimate.summary.number}`);
</script>

<template>
    <Head :title="title" />
    <Breadcrumb
        :trail="[
            { label: 'Estimates', href: estimateUrl() },
            { label: estimate.summary.number, href: estimateUrl(estimate.summary.uuid) },
            { label: 'Edit' },
        ]"
    />
    <PageHeader :title="title" />
    <!-- Keyed by estimate, not by version: a refused save must keep what was typed. -->
    <EstimateForm :key="estimate.summary.uuid" :estimate="estimate" />
</template>
