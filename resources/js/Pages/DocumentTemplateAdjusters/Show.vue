<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import TemplateShow from '@/Modules/DocumentTemplates/components/TemplateShow.vue';
import { DOCUMENT_TEMPLATE_ADJUSTERS as KIND } from '@/Modules/DocumentTemplates/kinds';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { template, canUpdate, canDelete, canRestore } = defineProps<{
    template: Modules.DocumentTemplates.Data.DocumentTemplateDetailData;
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
}>();
</script>

<template>
    <Head :title="template.data.template_name" />
    <TemplateShow
        :kind="KIND"
        :template="template.data"
        :can-update="canUpdate"
        :can-delete="canDelete"
        :can-restore="canRestore"
    />
</template>
