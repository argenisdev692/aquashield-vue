<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import Breadcrumb from '@/Components/Breadcrumb.vue';
import PageHeader from '@/Components/PageHeader.vue';
import ClaimWizard from '@/Modules/Claims/components/ClaimWizard.vue';
import { claimUrl } from '@/Modules/Claims/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { canAssign, googleMapsApiKey = '' } = defineProps<{
    canAssign: boolean;
    googleMapsApiKey?: string;
}>();
</script>

<template>
    <Head title="New claim" />
    <Breadcrumb :trail="[{ label: 'Claims', href: claimUrl() }, { label: 'New claim' }]" />
    <PageHeader
        title="Create new claim"
        subtitle="Complete the information below to submit a new claim."
    />
    <ClaimWizard :can-assign="canAssign" :google-maps-api-key="googleMapsApiKey" />
</template>
