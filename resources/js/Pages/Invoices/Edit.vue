<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import Breadcrumb from '@/Components/Breadcrumb.vue';
import PageHeader from '@/Components/PageHeader.vue';
import InvoiceForm from '@/Modules/Invoices/components/InvoiceForm.vue';
import { invoiceUrl, type InvoiceDetail } from '@/Modules/Invoices/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { invoice } = defineProps<{ invoice: InvoiceDetail }>();

const title = computed(() => `Edit invoice ${invoice.summary.number}`);
const reloads = shallowRef(0);
</script>

<template>
    <Head :title="title" />
    <Breadcrumb
        :trail="[
            { label: 'Invoices', href: invoiceUrl() },
            { label: invoice.summary.number, href: invoiceUrl(invoice.summary.uuid) },
            { label: 'Edit' },
        ]"
    />
    <PageHeader :title="title" />
    <div class="mt-6">
        <!-- Keyed by invoice, not by version: a refused save must keep what was typed. -->
        <InvoiceForm
            :key="`${invoice.summary.uuid}:${reloads}`"
            :subject="{ invoice }"
            @reload="reloads += 1"
        />
    </div>
</template>
