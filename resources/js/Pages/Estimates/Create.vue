<script setup lang="ts">
import { computed } from 'vue';
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import Breadcrumb from '@/Components/Breadcrumb.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import PageHeader from '@/Components/PageHeader.vue';
import EstimateForm from '@/Modules/Estimates/components/EstimateForm.vue';
import { estimateUrl, type EstimateDetail } from '@/Modules/Estimates/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { claim, claimNotReady, parent } = defineProps<{
    claim: Shared.Application.DTOs.SelectOptionData | null;
    /** A claim was asked for, but its scope sheet is not registered or it is not theirs. */
    claimNotReady: boolean;
    parent: EstimateDetail | null;
}>();

const title = computed(() =>
    parent === null ? 'New estimate' : `Supplement to ${parent.summary.number}`,
);
</script>

<template>
    <Head :title="title" />
    <Breadcrumb :trail="[{ label: 'Estimates', href: estimateUrl() }, { label: title }]" />
    <PageHeader :title="title" />
    <FormAlert
        class="mt-6"
        :message="
            claimNotReady
                ? 'That claim cannot be estimated yet: register its scope sheet first, or choose another claim.'
                : null
        "
    />
    <!-- Keyed: another claim or parent must never inherit this draft. -->
    <EstimateForm
        :key="parent?.summary.uuid ?? claim?.value ?? 'new'"
        :claim="claim"
        :parent="parent"
    />
</template>
