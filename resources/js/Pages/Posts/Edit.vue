<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
import { ArrowLeft } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import PostForm from './components/PostForm.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { aiOptions, post, categoryOptions, returnTo } = defineProps<{
    aiOptions: Modules.Post.Application.DTOs.PostAiOptionsData;
    post: { data: Modules.Post.Application.DTOs.PostData };
    categoryOptions: Modules.Post.Application.DTOs.PostCategoryData[];
    returnTo: string;
}>();
</script>

<template>
    <Head :title="`Edit ${post.data.title}`" />
    <PageHeader title="Edit post" :subtitle="post.data.title">
        <template #actions>
            <Button as-child variant="outline" size="header">
                <Link :href="returnTo">
                    <ArrowLeft class="size-4" aria-hidden="true" />
                    Back
                </Link>
            </Button>
        </template>
    </PageHeader>
    <PostForm
        :key="post.data.uuid"
        class="mt-6"
        :ai-options="aiOptions"
        :category-options="categoryOptions"
        :post="post.data"
        :return-to="returnTo"
    />
</template>
