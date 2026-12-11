<script setup lang="ts">
import { computed } from 'vue';
import { Head } from '@inertiajs/vue3';
import PageHeader from '@/Components/PageHeader.vue';
import AppLayout from '@/layouts/AppLayout.vue';
import EsxFileForm from '@/Modules/EsxFiles/components/EsxFileForm.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { file } = defineProps<{ file: Modules.EsxFiles.Data.EsxFileDetailData }>();

const title = computed(() => `Edit ${file.data.file_name}`);
</script>

<template>
    <Head :title="title" />
    <PageHeader :title="title" />
    <!-- Keyed: another file must never inherit this one's draft. -->
    <EsxFileForm :key="file.data.uuid" :file="file.data" />
</template>
