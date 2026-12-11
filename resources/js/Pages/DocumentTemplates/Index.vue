<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import TemplateIndex from '@/Modules/DocumentTemplates/components/TemplateIndex.vue';
import { DOCUMENT_TEMPLATES as KIND } from '@/Modules/DocumentTemplates/kinds';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const {
    templates,
    filters,
    types,
    errors = undefined,
    ...abilities
} = defineProps<{
    templates: Modules.DocumentTemplates.Data.DocumentTemplateCollectionData;
    filters: Modules.DocumentTemplates.Data.DocumentTemplateFilterData;
    types: string[];
    canCreate: boolean;
    canView: boolean;
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
    canBulkDelete: boolean;
    canBulkRestore: boolean;
    canExport: boolean;
    errors?: Record<string, string>;
}>();
</script>

<template>
    <Head :title="KIND.title" />
    <TemplateIndex
        v-bind="abilities"
        :kind="KIND"
        :templates="templates"
        :filters="filters"
        :types="types"
        :errors="errors"
    />
</template>
