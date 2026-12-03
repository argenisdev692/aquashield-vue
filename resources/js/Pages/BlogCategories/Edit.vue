<script setup lang="ts">
import { Head } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import BlogCategoryForm from './components/BlogCategoryForm.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { category } = defineProps<{ category: Modules.Blog.Data.BlogCategoryDetailData }>();
</script>

<template>
    <Head :title="`Edit ${category.data.blog_category_name}`" />
    <PageHeader
        :title="`Edit ${category.data.blog_category_name}`"
        subtitle="Update the category details, image or publication status."
    />
    <BlogCategoryForm :key="category.data.uuid" class="mt-6" :category="category.data" />
</template>
