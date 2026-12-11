<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import TemplateForm from '@/Modules/DocumentTemplates/components/TemplateForm.vue';
import { DOCUMENT_TEMPLATE_ADJUSTERS as KIND } from '@/Modules/DocumentTemplates/kinds';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { publicAdjusters = undefined } = defineProps<{
    publicAdjusters?: Shared.Application.DTOs.SelectOptionData[];
}>();
</script>

<template>
    <Head :title="`New ${KIND.singular}`" />
    <PageHeader :title="`New ${KIND.singular}`" />
    <TemplateForm :kind="KIND" :owners="publicAdjusters" />
</template>
