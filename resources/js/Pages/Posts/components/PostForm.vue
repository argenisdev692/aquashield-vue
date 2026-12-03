<script setup lang="ts">
/** Create and edit share one form; the server stays authoritative. */
import {
    computed,
    defineAsyncComponent,
    nextTick,
    shallowRef,
    useTemplateRef,
    watch,
    type HTMLAttributes,
} from 'vue';
import { router } from '@inertiajs/vue3';
import { Eye, Image as ImageIcon, PencilLine, RotateCcw, Sparkles, Trash2 } from '@lucide/vue';
import ChunkLoadError from '@/Components/ChunkLoadError.vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import DateTimeField from '@/Components/Forms/DateTimeField.vue';
import FieldShell from '@/Components/Forms/FieldShell.vue';
import FileDropzone from '@/Components/Forms/FileDropzone.vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import StickyFormBar from '@/Components/Forms/StickyFormBar.vue';
import TextField from '@/Components/Forms/TextField.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import UnsavedChangesDialog from '@/Components/Forms/UnsavedChangesDialog.vue';
import { useFilePreviews } from '@/Components/Forms/useFilePreviews';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { Tabs, TabsList, TabsPanel, TabsTab } from '@/Components/ui/tabs';
import { Tag } from '@/Components/ui/tag';
import { focusFieldByName, useUnsavedChangesWarning, useZodForm } from '@/lib/forms';
import { useNavigationGuard } from '@/lib/leave-guard';
import { cn } from '@/lib/utils';
import PostAiStudio from '@/Modules/Post/components/PostAiStudio.vue';
import type { PostAiDraft } from '@/Modules/Post/composables/usePostAiStudio';
import {
    emptyPostForm,
    isPostStatus,
    postSchema,
    postStatusLabel,
    postStatusOptions,
    toDateTimeLocal,
    toPostForm,
    toPostPayload,
} from '@/Modules/Post/schemas/post';
import PostContent from './PostContent.vue';
import PostStatusTag from './PostStatusTag.vue';
import RichTextEditorSkeleton from './RichTextEditorSkeleton.vue';

/* Several roots (form and dialogs), so the page's class is applied by hand. */
defineOptions({ inheritAttrs: false });

/* The editor is the heaviest chunk of the screen: the form does not wait for it. */
const RichTextEditor = defineAsyncComponent({
    loader: () => import('./RichTextEditor.vue'),
    loadingComponent: RichTextEditorSkeleton,
    errorComponent: ChunkLoadError,
    delay: 0,
});

const {
    aiOptions,
    categoryOptions,
    post = undefined,
    returnTo = undefined,
    class: className = undefined,
} = defineProps<{
    aiOptions: Modules.Post.Application.DTOs.PostAiOptionsData;
    categoryOptions: Modules.Post.Application.DTOs.PostCategoryData[];
    post?: Modules.Post.Application.DTOs.PostData;
    returnTo?: string;
    class?: HTMLAttributes['class'];
}>();

const editing = computed(() => post !== undefined);

const { form, errors, submit, submitAttempts, touch, setField, setFields } = useZodForm({
    initial: post === undefined ? emptyPostForm(categoryOptions) : toPostForm(post),
    schema: postSchema,
});

useUnsavedChangesWarning(() => form.isDirty);
const guard = useNavigationGuard(() => form.isDirty);

const minimumSchedule = toDateTimeLocal(new Date().toISOString()) ?? undefined;
const tab = shallowRef<string>('write');
const unpublishOpen = shallowRef(false);
const generatedCoverUrl = shallowRef<string | null>(null);

const coverFiles = computed<File[]>({
    get: () => (form.cover_image === null ? [] : [form.cover_image]),
    set: (files) => setFields({ cover_image: files[0] ?? null, remove_cover: false }),
});
const coverPreviews = useFilePreviews(coverFiles);
const existingCover = computed(() => post?.cover_image_url ?? null);
const coverUrl = computed(() => {
    const selected = coverPreviews.value[0]?.url;

    if (selected !== undefined || form.cover_image !== null || form.remove_cover) {
        return selected ?? null;
    }

    return generatedCoverUrl.value ?? existingCover.value;
});

/* Removing or undoing moves focus to what replaced the control. */
const coverPreview = useTemplateRef<HTMLElement>('coverPreview');
const coverWarning = useTemplateRef<HTMLElement>('coverWarning');
const removeSlot = useTemplateRef<HTMLElement>('removeSlot');

watch(
    () => form.remove_cover,
    async (removed) => {
        await nextTick();
        (removed ? coverWarning.value : removeSlot.value?.querySelector('button'))?.focus();
    },
);
watch(
    () => form.cover_image,
    async (file, previous) => {
        if (previous !== null && file === null) {
            await nextTick();
            coverPreview.value?.focus();
        }
    },
);

const removeCover = (): void => {
    if (form.cover_image) {
        setFields({ cover_image: null, remove_cover: false });
    } else {
        setField('remove_cover', true);
    }
};

/*
 * A post can sit under a suspended category: the select must show it, but the
 * server only accepts active ones, so saving is blocked with an explanation.
 */
const suspendedCategory = computed(() =>
    post !== undefined &&
    post.category.uuid !== '' &&
    !categoryOptions.some((option) => option.uuid === post.category.uuid)
        ? post.category
        : null,
);
const categoryChoices = computed(() => [
    ...categoryOptions.map((category) => ({ value: category.uuid, label: category.name })),
    ...(suspendedCategory.value
        ? [
              {
                  value: suspendedCategory.value.uuid,
                  label: `${suspendedCategory.value.name} (suspended)`,
              },
          ]
        : []),
]);
const categoryIsSuspended = computed(() => suspendedCategory.value?.uuid === form.category_uuid);

const focusErrorField = async (field: string): Promise<void> => {
    if (field === 'content') {
        tab.value = 'write';
        await nextTick();
    }

    focusFieldByName(field);
};

const changeStatus = (value: string | number | null): void => {
    const status = String(value ?? '');

    if (isPostStatus(status)) {
        setFields({
            status,
            scheduled_at: status === 'scheduled' ? form.scheduled_at : null,
        });
    }
};

/* The generation UUID is kept so the server attaches its metadata and cover. */
const applyAiDraft = (draft: PostAiDraft, generationUuid: string): void => {
    setFields({
        title: draft.title,
        content: draft.content,
        excerpt: draft.excerpt,
        meta_title: draft.meta_title,
        meta_description: draft.meta_description,
        meta_keywords: draft.meta_keywords,
        cover_image: null,
        remove_cover: false,
        generation_uuid: generationUuid,
    });
    generatedCoverUrl.value = draft.cover_image_url;
};

const save = (): void => {
    unpublishOpen.value = false;
    submit(() => {
        const request = form.transform((data) => toPostPayload(data));
        const options = { preserveScroll: true, preserveState: 'errors' as const };

        if (post === undefined) {
            request.post('/posts', options);

            return;
        }

        request.put(`/posts/${post.uuid}`, options);
    });
};

/* Leaving `published` takes the article off the public blog, so it is confirmed. */
const onSubmit = (): void => {
    if (post?.status === 'published' && form.status !== 'published') {
        unpublishOpen.value = true;

        return;
    }

    save();
};

const cancel = (): void => {
    router.visit(returnTo ?? (post === undefined ? '/posts' : `/posts/${post.uuid}`));
};

const labels = {
    title: 'Title',
    content: 'Content',
    excerpt: 'Excerpt',
    meta_title: 'SEO title',
    meta_description: 'SEO description',
    meta_keywords: 'SEO keywords',
    category_uuid: 'Category',
    status: 'Status',
    scheduled_at: 'Publication date',
    cover_image: 'Cover image',
    message: 'Post',
};

const metrics = computed(() =>
    post?.is_ai_generated
        ? [
              { label: 'SEO', value: post.seo_score },
              { label: 'E-E-A-T', value: post.eeat_score },
              { label: 'Human writing', value: post.human_writing_index },
              { label: 'AI detection risk', value: post.ai_detection_risk },
          ].flatMap(({ label, value }) =>
              value === null ? [] : [{ label, score: Math.min(100, Math.max(0, value)) }],
          )
        : [],
);

const WARNING = 'bg-aq-warning/10 text-aq-warning-strong rounded-lg p-3 text-xs';
</script>

<template>
    <form
        :class="cn('grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start', className)"
        novalidate
        :aria-busy="form.processing"
        @submit.prevent="onSubmit"
    >
        <div class="lg:col-span-2">
            <FormErrorSummary
                :errors="errors"
                :labels="labels"
                :submit-attempts="submitAttempts"
                :on-field-focus="focusErrorField"
            />
        </div>

        <div class="lg:col-span-2">
            <PostAiStudio
                :ai-options="aiOptions"
                :category-uuid="form.category_uuid"
                :disabled="form.processing"
                @apply="applyAiDraft"
            />
        </div>

        <Card class="min-w-0 overflow-hidden">
            <CardHeader class="border-aq-shell-line border-b">
                <div class="flex items-start justify-between gap-3">
                    <div>
                        <CardTitle>Article</CardTitle>
                        <CardDescription>
                            Write the reader-facing content and preview it before publishing.
                        </CardDescription>
                    </div>
                    <Tag v-if="post?.is_ai_generated" class="shrink-0">
                        <Sparkles class="mr-1 size-3" aria-hidden="true" />
                        AI assisted
                    </Tag>
                </div>
            </CardHeader>
            <CardContent class="space-y-5 p-4 sm:p-6">
                <TextField
                    label="Post title"
                    name="title"
                    placeholder="How to document water damage correctly"
                    required
                    maxlength="180"
                    :autofocus="!editing"
                    :disabled="form.processing"
                    :model-value="form.title"
                    :error="errors.title"
                    @update:model-value="setField('title', $event)"
                    @blur="touch('title')"
                />
                <TextareaField
                    label="Excerpt"
                    name="excerpt"
                    hint="Optional summary used in listings and search results."
                    :rows="3"
                    maxlength="500"
                    :disabled="form.processing"
                    :model-value="form.excerpt"
                    :error="errors.excerpt"
                    @update:model-value="setField('excerpt', $event)"
                    @blur="touch('excerpt')"
                />

                <Tabs v-model="tab" class="min-w-0">
                    <TabsList
                        class="border-aq-shell-line bg-surface-50 dark:bg-surface-950 mb-4 rounded-lg border px-1"
                    >
                        <TabsTab value="write">
                            <PencilLine class="size-4" aria-hidden="true" />
                            Write
                        </TabsTab>
                        <TabsTab value="preview">
                            <Eye class="size-4" aria-hidden="true" />
                            Preview
                        </TabsTab>
                    </TabsList>

                    <TabsPanel value="write" keep-mounted :padded="false">
                        <FieldShell
                            v-slot="{ id, describedBy, labelledBy, invalid }"
                            label="Content"
                            name="content"
                            label-as="group"
                            hint="H2/H3, bold, italic, links, lists and quotes are supported."
                            :error="errors.content"
                            required
                        >
                            <RichTextEditor
                                :id="id"
                                name="content"
                                required
                                aria-label="Content"
                                :labelled-by="labelledBy"
                                :described-by="describedBy"
                                :invalid="invalid"
                                :disabled="form.processing"
                                :model-value="form.content"
                                @update:model-value="setField('content', $event)"
                                @blur="touch('content')"
                            />
                        </FieldShell>
                    </TabsPanel>

                    <TabsPanel value="preview" :padded="false">
                        <section aria-label="Post preview">
                            <article
                                class="border-aq-content-line bg-surface-0 dark:bg-surface-900 rounded-xl border p-5 sm:p-8"
                            >
                                <div class="mb-6 flex flex-wrap items-center gap-2">
                                    <PostStatusTag :status="form.status" />
                                    <span class="text-surface-500 dark:text-surface-300 text-xs">
                                        Preview · not saved
                                    </span>
                                </div>
                                <h2
                                    class="text-surface-900 dark:text-surface-0 text-3xl font-semibold tracking-tight sm:text-4xl"
                                >
                                    {{ form.title || 'Untitled post' }}
                                </h2>
                                <p
                                    v-if="form.excerpt"
                                    class="text-surface-600 dark:text-surface-300 mt-4 text-lg"
                                >
                                    {{ form.excerpt }}
                                </p>
                                <div class="border-aq-shell-line mt-8 border-t pt-8">
                                    <!-- Editor output or a server-sanitized draft. -->
                                    <PostContent :html="form.content" />
                                </div>
                            </article>
                        </section>
                    </TabsPanel>
                </Tabs>
            </CardContent>
        </Card>

        <aside class="flex min-w-0 flex-col gap-4 lg:sticky lg:top-20">
            <Card>
                <CardHeader>
                    <CardTitle>Publish</CardTitle>
                    <CardDescription>Control visibility and timing.</CardDescription>
                </CardHeader>
                <CardContent class="flex flex-col gap-4">
                    <SelectField
                        label="Status"
                        name="status"
                        required
                        :options="postStatusOptions"
                        :disabled="form.processing"
                        :model-value="form.status"
                        :error="errors.status"
                        @update:model-value="changeStatus"
                        @blur="touch('status')"
                    />
                    <SelectField
                        label="Category"
                        name="category_uuid"
                        required
                        :options="categoryChoices"
                        :placeholder="
                            categoryChoices.length === 0
                                ? 'No active categories'
                                : 'Choose a category'
                        "
                        :disabled="form.processing || categoryChoices.length === 0"
                        :model-value="form.category_uuid || null"
                        :error="errors.category_uuid"
                        @update:model-value="setField('category_uuid', String($event ?? ''))"
                        @blur="touch('category_uuid')"
                    />
                    <p
                        v-if="categoryIsSuspended && suspendedCategory"
                        role="alert"
                        :class="WARNING"
                    >
                        {{ suspendedCategory.name }} is suspended. Choose an active category to save
                        this post.
                    </p>
                    <p v-if="categoryOptions.length === 0" role="alert" :class="WARNING">
                        Create an active blog category before saving a post.
                    </p>
                    <DateTimeField
                        v-if="form.status === 'scheduled'"
                        label="Publication date"
                        name="scheduled_at"
                        hint="Choose a future local time. It is converted to UTC when saved."
                        required
                        :min="minimumSchedule"
                        :disabled="form.processing"
                        :model-value="form.scheduled_at ?? ''"
                        :error="errors.scheduled_at"
                        @update:model-value="setField('scheduled_at', $event || null)"
                        @blur="touch('scheduled_at')"
                    />
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Cover image</CardTitle>
                    <CardDescription
                        >Optional 16:9 artwork for listings and articles.</CardDescription
                    >
                </CardHeader>
                <CardContent class="flex flex-col gap-4">
                    <div
                        ref="coverPreview"
                        role="group"
                        aria-label="Cover preview"
                        tabindex="-1"
                        class="border-aq-content-line bg-surface-100 focus-visible:outline-aq-focus dark:bg-surface-800 relative aspect-video overflow-hidden rounded-xl border transition-shadow duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                    >
                        <img
                            v-if="coverUrl"
                            :src="coverUrl"
                            :alt="`${form.title || 'Post'} cover`"
                            class="size-full object-cover"
                        />
                        <div
                            v-else
                            class="text-surface-500 dark:text-surface-300 flex size-full flex-col items-center justify-center gap-2"
                        >
                            <ImageIcon class="size-8" aria-hidden="true" />
                            <span class="text-xs">No cover selected</span>
                        </div>
                    </div>

                    <div
                        v-if="form.remove_cover && existingCover"
                        ref="coverWarning"
                        role="status"
                        tabindex="-1"
                        class="bg-aq-warning/10 focus-visible:outline-aq-focus flex items-center justify-between gap-2 rounded-lg p-3 transition-shadow duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                    >
                        <p class="text-aq-warning-strong text-xs">
                            Cover will be removed when saved.
                        </p>
                        <Button
                            variant="ghost"
                            size="xs"
                            :disabled="form.processing"
                            @click="setField('remove_cover', false)"
                        >
                            <RotateCcw aria-hidden="true" />
                            Undo
                        </Button>
                    </div>

                    <!-- The wrapper gives the focus move a DOM element to search. -->
                    <div v-if="coverUrl" ref="removeSlot" class="grid">
                        <Button
                            variant="outline"
                            size="sm"
                            :disabled="form.processing"
                            @click="removeCover"
                        >
                            <Trash2 aria-hidden="true" />
                            {{ form.cover_image ? 'Remove selected image' : 'Remove cover' }}
                        </Button>
                    </div>

                    <FileDropzone
                        v-model:files="coverFiles"
                        label="Cover image"
                        name="cover_image"
                        accept="image/jpeg,image/png,image/webp"
                        :max-size-mb="4"
                        :max-files="1"
                        hint="JPEG, PNG or WebP · up to 4 MB. The server validates dimensions and re-encodes the image."
                        :disabled="form.processing"
                        :error="errors.cover_image"
                        @blur="touch('cover_image')"
                    />
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle>Search appearance</CardTitle>
                    <CardDescription>
                        Optional metadata for search and social previews.
                    </CardDescription>
                </CardHeader>
                <CardContent class="flex flex-col gap-4">
                    <TextField
                        label="SEO title"
                        name="meta_title"
                        :hint="`${form.meta_title.length}/180 characters`"
                        maxlength="180"
                        :disabled="form.processing"
                        :model-value="form.meta_title"
                        :error="errors.meta_title"
                        @update:model-value="setField('meta_title', $event)"
                        @blur="touch('meta_title')"
                    />
                    <TextareaField
                        label="SEO description"
                        name="meta_description"
                        :hint="`${form.meta_description.length}/320 characters`"
                        :rows="4"
                        maxlength="320"
                        :disabled="form.processing"
                        :model-value="form.meta_description"
                        :error="errors.meta_description"
                        @update:model-value="setField('meta_description', $event)"
                        @blur="touch('meta_description')"
                    />
                    <TextField
                        label="SEO keywords"
                        name="meta_keywords"
                        hint="Comma-separated phrases."
                        maxlength="500"
                        :disabled="form.processing"
                        :model-value="form.meta_keywords"
                        :error="errors.meta_keywords"
                        @update:model-value="setField('meta_keywords', $event)"
                        @blur="touch('meta_keywords')"
                    />
                </CardContent>
            </Card>

            <Card v-if="metrics.length > 0">
                <CardHeader>
                    <CardTitle class="flex items-center gap-2">
                        <Sparkles class="text-aq-accent-text size-4" aria-hidden="true" />
                        Content quality
                    </CardTitle>
                    <CardDescription>Scores from the assisted drafting workflow.</CardDescription>
                </CardHeader>
                <CardContent class="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                    <div
                        v-for="metric in metrics"
                        :key="metric.label"
                        class="flex flex-col gap-1.5"
                    >
                        <div class="flex items-center justify-between gap-3 text-xs">
                            <span class="text-surface-700 dark:text-surface-200 font-medium">
                                {{ metric.label }}
                            </span>
                            <span class="text-surface-500 dark:text-surface-300 tabular-nums">
                                {{ metric.score }}/100
                            </span>
                        </div>
                        <div
                            role="meter"
                            :aria-label="metric.label"
                            aria-valuemin="0"
                            aria-valuemax="100"
                            :aria-valuenow="metric.score"
                            class="bg-surface-100 dark:bg-surface-800 h-1.5 overflow-hidden rounded-full"
                        >
                            <span
                                class="bg-aq-accent block h-full rounded-full"
                                :style="{ width: `${metric.score}%` }"
                            />
                        </div>
                    </div>
                </CardContent>
            </Card>
        </aside>

        <StickyFormBar
            class="lg:col-span-2"
            :summary="`${form.title || 'Untitled post'} · ${postStatusLabel(form.status)}`"
            :is-dirty="form.isDirty"
            :processing="form.processing"
            :submit-label="editing ? 'Save post' : 'Create post'"
            cancel-label="Cancel"
            :idle-label="editing ? 'Post loaded' : 'New post'"
            idle-tone="neutral"
            :processing-label="editing ? 'Saving post…' : 'Creating post…'"
            :disabled="categoryChoices.length === 0 || categoryIsSuspended"
            @cancel="cancel"
        />
    </form>

    <CrudDialog
        v-model:open="unpublishOpen"
        title="Remove this post from the public blog?"
        description="Saving it as a draft or scheduled post takes it off the public blog."
        confirm-label="Save without publishing"
        cancel-label="Keep published"
        confirm-variant="destructive"
        @confirm="save"
    >
        <p class="text-surface-700 dark:text-surface-200 text-sm">
            The article and its SEO settings stay here, but the publication date is cleared.
            Publishing again later sets a new date.
        </p>
    </CrudDialog>

    <UnsavedChangesDialog :guard="guard" />
</template>
