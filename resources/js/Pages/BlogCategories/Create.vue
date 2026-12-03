<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import BlogCategoryForm from './components/BlogCategoryForm.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });
</script>

<template>
    <Head title="Create blog category" />
    <PageHeader
        title="Create blog category"
        subtitle="Add the name, optional summary, image and publication status."
    />
    <BlogCategoryForm class="mt-6" />
</template>
