<script setup lang="ts">
import { Head, Link } from '@inertiajs/vue3';
import { ArrowLeft } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import PostForm from './components/PostForm.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { aiOptions, categoryOptions, returnTo } = defineProps<{
    aiOptions: Modules.Post.Application.DTOs.PostAiOptionsData;
    categoryOptions: Modules.Post.Application.DTOs.PostCategoryData[];
    returnTo: string;
}>();
</script>

<template>
    <Head title="Create post" />
    <PageHeader
        title="Create post"
        subtitle="Draft, polish and publish an article for the public blog."
    >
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
        class="mt-6"
        :ai-options="aiOptions"
        :category-options="categoryOptions"
        :return-to="returnTo"
    />
</template>
