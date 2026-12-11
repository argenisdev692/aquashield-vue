<script setup lang="ts">
import { computed } from 'vue';
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import W9DraftForm from '@/Modules/TaxDocuments/components/W9DraftForm.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { form, payee } = defineProps<{
    form: Modules.TaxDocuments.Data.W9FormData;
    payee: Modules.TaxDocuments.Data.TaxPayeeData;
}>();

const title = computed(() => `Edit W-9, version ${form.version}`);
</script>

<template>
    <Head :title="title" />
    <PageHeader :title="title" :subtitle="payee.display_name" />
    <!-- Keyed: another version must never inherit this one's draft. -->
    <W9DraftForm :key="form.uuid" :form="form" />
</template>
