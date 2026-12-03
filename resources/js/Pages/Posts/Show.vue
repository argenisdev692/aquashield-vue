<script setup lang="ts">
import { computed, shallowRef, useId } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import {
    ArrowLeft,
    CalendarClock,
    Eye,
    Pencil,
    RotateCcw,
    Sparkles,
    Trash2,
    UserRound,
} from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { formatDateTime } from '@/lib/date';
import { writeFailureHandlers } from '@/lib/inertia-errors';
import PostContent from './components/PostContent.vue';
import PostStatusTag from './components/PostStatusTag.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { post, canUpdate, canDelete, canRestore, returnTo } = defineProps<{
    post: { data: Modules.Post.Application.DTOs.PostData };
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
    returnTo: string;
}>();

const record = computed(() => post.data);
const titleId = useId();

const deleteOpen = shallowRef(false);
const deletePending = shallowRef(false);
const deleteError = shallowRef<string | null>(null);
const restorePending = shallowRef(false);
const actionError = shallowRef<string | null>(null);

const askDelete = (): void => {
    deleteError.value = null;
    deleteOpen.value = true;
};

const confirmDelete = (): void => {
    if (deletePending.value) {
        return;
    }

    deletePending.value = true;
    deleteError.value = null;
    router.delete(`/posts/${record.value.uuid}`, {
        preserveScroll: true,
        ...writeFailureHandlers((message) => {
            deleteError.value = message;
        }, 'The post could not be deleted. Try again.'),
        onSuccess: () => {
            deleteOpen.value = false;
        },
        onFinish: () => {
            deletePending.value = false;
        },
    });
};

const restore = (): void => {
    if (restorePending.value) {
        return;
    }

    restorePending.value = true;
    actionError.value = null;
    router.patch(
        `/posts/${record.value.uuid}/restore`,
        {},
        {
            preserveScroll: true,
            ...writeFailureHandlers((message) => {
                actionError.value = message;
            }, 'The post could not be restored. Try again.'),
            onFinish: () => {
                restorePending.value = false;
            },
        },
    );
};

const publishing = computed(() => [
    { label: 'Category', value: record.value.category.name },
    { label: 'Author', value: record.value.author_name ?? 'Unknown author' },
    { label: 'Scheduled', value: formatDateTime(record.value.scheduled_at) || 'Not scheduled' },
    { label: 'Published', value: formatDateTime(record.value.published_at) || 'Not published' },
]);
const seo = computed(() => [
    { label: 'SEO title', value: record.value.meta_title },
    { label: 'SEO description', value: record.value.meta_description },
    { label: 'SEO keywords', value: record.value.meta_keywords },
]);
const scores = computed(() => [
    { label: 'SEO', value: record.value.seo_score },
    { label: 'E-E-A-T', value: record.value.eeat_score },
    { label: 'Human', value: record.value.human_writing_index },
    { label: 'AI risk', value: record.value.ai_detection_risk },
]);

const MUTED = 'text-surface-500 dark:text-surface-300';
</script>

<template>
    <Head :title="`${record.title} · Post`" />
    <PageHeader title="Post preview" :subtitle="record.slug">
        <template #actions>
            <Button as-child variant="outline" size="header">
                <Link :href="returnTo">
                    <ArrowLeft class="size-4" aria-hidden="true" />
                    Back
                </Link>
            </Button>
            <Button v-if="canUpdate" as-child size="header">
                <Link :href="`/posts/${record.uuid}/edit`">
                    <Pencil class="size-4" aria-hidden="true" />
                    Edit post
                </Link>
            </Button>
            <Button v-if="canDelete" variant="destructive" size="header" @click="askDelete">
                <Trash2 class="size-4" aria-hidden="true" />
                Delete
            </Button>
        </template>
    </PageHeader>

    <div class="mt-6 flex flex-col gap-6">
        <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
                <PostStatusTag :status="record.status" :deleted="record.is_deleted" />
                <span
                    v-if="record.is_ai_generated"
                    class="text-aq-accent-text inline-flex items-center gap-1 text-xs font-medium"
                >
                    <Sparkles class="size-3.5" aria-hidden="true" />
                    AI assisted
                </span>
            </div>
            <h2
                :id="titleId"
                class="text-surface-900 dark:text-surface-0 mt-3 max-w-4xl text-3xl font-semibold tracking-tight sm:text-4xl"
            >
                {{ record.title }}
            </h2>
            <p
                v-if="record.excerpt"
                class="text-surface-600 dark:text-surface-300 mt-3 max-w-3xl text-lg"
            >
                {{ record.excerpt }}
            </p>
        </div>

        <div
            v-if="record.is_deleted"
            class="border-aq-warning/30 bg-aq-warning/10 flex flex-col gap-3 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between"
        >
            <p class="text-aq-warning-strong text-sm">
                This post is deleted and hidden from public reads.
            </p>
            <Button
                v-if="canRestore"
                variant="outline"
                size="sm"
                :disabled="restorePending"
                @click="restore"
            >
                <RotateCcw class="size-4" aria-hidden="true" />
                {{ restorePending ? 'Restoring…' : 'Restore post' }}
            </Button>
        </div>

        <p
            v-if="actionError"
            role="alert"
            class="bg-aq-danger/10 text-aq-danger-strong rounded-lg p-3 text-sm"
        >
            {{ actionError }}
        </p>

        <div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
            <article :aria-labelledby="titleId" class="min-w-0">
                <Card class="overflow-hidden">
                    <img
                        v-if="record.cover_image_url"
                        :src="record.cover_image_url"
                        :alt="`${record.title} cover`"
                        class="aspect-[16/9] w-full object-cover"
                    />
                    <CardContent class="p-5 sm:p-8 lg:p-10">
                        <div
                            class="border-aq-shell-line mb-8 flex flex-wrap items-center gap-x-4 gap-y-2 border-b pb-5 text-xs"
                            :class="MUTED"
                        >
                            <span class="inline-flex items-center gap-1.5">
                                <Eye class="size-3.5" aria-hidden="true" />
                                {{ record.category.name }}
                            </span>
                            <span class="inline-flex items-center gap-1.5">
                                <UserRound class="size-3.5" aria-hidden="true" />
                                {{ record.author_name ?? 'Unknown author' }}
                            </span>
                            <span
                                v-if="record.published_at"
                                class="inline-flex items-center gap-1.5"
                            >
                                <CalendarClock class="size-3.5" aria-hidden="true" />
                                {{ formatDateTime(record.published_at) }}
                            </span>
                        </div>
                        <PostContent :html="record.content" />
                    </CardContent>
                </Card>
            </article>

            <aside class="flex min-w-0 flex-col gap-4 lg:sticky lg:top-20">
                <Card>
                    <CardHeader>
                        <CardTitle>Publishing</CardTitle>
                        <CardDescription>Lifecycle and ownership.</CardDescription>
                    </CardHeader>
                    <CardContent class="flex flex-col gap-3 text-sm">
                        <div class="flex items-start justify-between gap-3">
                            <span :class="MUTED">Status</span>
                            <PostStatusTag :status="record.status" :deleted="record.is_deleted" />
                        </div>
                        <div
                            v-for="row in publishing"
                            :key="row.label"
                            class="flex items-start justify-between gap-3"
                        >
                            <span :class="MUTED">{{ row.label }}</span>
                            <span
                                class="text-surface-800 dark:text-surface-100 text-right font-medium"
                            >
                                {{ row.value }}
                            </span>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Search appearance</CardTitle>
                        <CardDescription>Metadata stored with this post.</CardDescription>
                    </CardHeader>
                    <CardContent class="flex flex-col gap-4">
                        <div v-for="block in seo" :key="block.label" class="flex flex-col gap-1">
                            <span class="text-xs font-medium" :class="MUTED">
                                {{ block.label }}
                            </span>
                            <p class="text-surface-700 dark:text-surface-200 text-sm break-words">
                                {{ block.value || 'Not set' }}
                            </p>
                        </div>
                    </CardContent>
                </Card>

                <Card v-if="record.is_ai_generated">
                    <CardHeader>
                        <CardTitle class="flex items-center gap-2">
                            <Sparkles class="text-aq-accent-text size-4" aria-hidden="true" />
                            Content quality
                        </CardTitle>
                        <CardDescription>
                            Scores from the assisted drafting workflow.
                        </CardDescription>
                    </CardHeader>
                    <CardContent class="grid grid-cols-2 gap-3">
                        <div
                            v-for="score in scores"
                            :key="score.label"
                            class="bg-surface-50 dark:bg-surface-800 rounded-lg p-3"
                        >
                            <p class="text-xs" :class="MUTED">{{ score.label }}</p>
                            <p
                                class="text-surface-900 dark:text-surface-0 mt-1 text-lg font-semibold tabular-nums"
                            >
                                {{ score.value ?? '—' }}
                                <span
                                    v-if="score.value !== null"
                                    class="text-surface-400 text-xs font-normal"
                                >
                                    /100
                                </span>
                            </p>
                        </div>
                    </CardContent>
                </Card>
            </aside>
        </div>
    </div>

    <CrudDialog
        v-model:open="deleteOpen"
        :title="`Delete ${record.title}?`"
        description="The post is soft-deleted and can be restored later. Public blog reads stop immediately."
        confirm-label="Delete post"
        confirm-variant="destructive"
        :loading="deletePending"
        :error="deleteError"
        @confirm="confirmDelete"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">{{ record.slug }}</p>
    </CrudDialog>
</template>
