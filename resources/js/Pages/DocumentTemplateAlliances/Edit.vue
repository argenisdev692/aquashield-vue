<script setup lang="ts">
import { computed } from 'vue';
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import TemplateForm from '@/Modules/DocumentTemplates/components/TemplateForm.vue';
import { DOCUMENT_TEMPLATE_ALLIANCES as KIND } from '@/Modules/DocumentTemplates/kinds';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { template, allianceCompanies } = defineProps<{
    template: Modules.DocumentTemplates.Data.DocumentTemplateDetailData;
    allianceCompanies: Shared.Application.DTOs.SelectOptionData[];
}>();

const title = computed(() => `Edit ${template.data.template_name}`);
</script>

<template>
    <Head :title="title" />
    <PageHeader :title="title" />
    <!-- Keyed: another template must never inherit this one's draft. -->
    <TemplateForm
        :key="template.data.uuid"
        :kind="KIND"
        :owners="allianceCompanies"
        :template="template.data"
    />
</template>
