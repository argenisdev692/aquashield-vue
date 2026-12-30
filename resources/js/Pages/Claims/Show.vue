<script setup lang="ts">
import { computed } from 'vue';
import { Head, Link } from '@inertiajs/vue3';
import { ArrowLeft } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import Breadcrumb from '@/Components/Breadcrumb.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import ClaimShow from '@/Modules/Claims/components/ClaimShow.vue';
import { claimUrl, OUTLINE_ACCENT, type ClaimDetail } from '@/Modules/Claims/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const props = defineProps<{
    claim: ClaimDetail;
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
    canAssignPublicAdjuster: boolean;
    canViewScopeSheet?: boolean;
    propertyPhotoUrl?: string | null;
    scopeSheetPhotos?: string[];
    scopeSheetRegisteredAt?: string | null;
    estimateCount?: number | null;
    latestEstimateUuid?: string | null;
    estimateApproved?: boolean;
    canCreateEstimate?: boolean;
    estimateReady?: boolean;
    invoiceCount?: number | null;
    latestInvoiceUuid?: string | null;
    invoiceIssued?: boolean;
    canCreateInvoice?: boolean;
    invoiceReady?: boolean;
}>();

const title = computed(() => `Claim ${props.claim.summary.claim_internal_id}`);
</script>

<template>
    <Head :title="title" />
    <Breadcrumb :trail="[{ label: 'Claims', href: claimUrl() }, { label: 'Claim Details' }]" />
    <PageHeader title="Claim Details" subtitle="View all information and progress for this claim.">
        <template #actions>
            <Button as-child variant="outline" size="lg" :class="OUTLINE_ACCENT">
                <Link :href="claimUrl()">
                    <ArrowLeft class="size-4" aria-hidden="true" />
                    Back to claims
                </Link>
            </Button>
        </template>
    </PageHeader>
    <!-- One instance per claim: its document state must not follow to another one. -->
    <ClaimShow :key="props.claim.summary.uuid" v-bind="props" />
</template>
