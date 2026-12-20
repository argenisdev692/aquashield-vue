<script setup lang="ts">
import { computed } from 'vue';
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import Breadcrumb from '@/Components/Breadcrumb.vue';
import PageHeader from '@/Components/PageHeader.vue';
import ClaimEditForm from '@/Modules/Claims/components/ClaimEditForm.vue';
import { claimUrl, type ClaimDetail } from '@/Modules/Claims/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { claim, canAssign } = defineProps<{ claim: ClaimDetail; canAssign: boolean }>();

const title = computed(() => `Edit claim ${claim.summary.claim_internal_id}`);
</script>

<template>
    <Head :title="title" />
    <Breadcrumb
        :trail="[
            { label: 'Claims', href: claimUrl() },
            { label: claim.summary.claim_internal_id, href: claimUrl(claim.summary.uuid) },
            { label: 'Edit' },
        ]"
    />
    <PageHeader :title="title" :subtitle="claim.summary.property.label" />
    <!-- One form instance per claim. -->
    <ClaimEditForm :key="claim.summary.uuid" :claim="claim" :can-assign="canAssign" />
</template>
