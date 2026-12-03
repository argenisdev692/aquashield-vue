<script setup lang="ts">
/** Create and edit share one form; the server stays authoritative. */
import { computed, type HTMLAttributes } from 'vue';
import { router } from '@inertiajs/vue3';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import ImageDropzone from '@/Components/Forms/ImageDropzone.vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import StickyFormBar from '@/Components/Forms/StickyFormBar.vue';
import TextField from '@/Components/Forms/TextField.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import UnsavedChangesDialog from '@/Components/Forms/UnsavedChangesDialog.vue';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { useUnsavedChangesWarning, useZodForm } from '@/lib/forms';
import { useNavigationGuard } from '@/lib/leave-guard';
import { cn } from '@/lib/utils';
import {
    blogCategorySchema,
    emptyBlogCategoryForm,
    toBlogCategoryForm,
} from '@/Modules/Blog/schemas/blogCategory';

/* Two roots (form and dialog), so the page's class is applied by hand. */
defineOptions({ inheritAttrs: false });

const { category = undefined, class: className = undefined } = defineProps<{
    category?: Modules.Blog.Data.BlogCategoryData;
    class?: HTMLAttributes['class'];
}>();

const editing = computed(() => category !== undefined);

const { form, errors, submit, submitAttempts, touch, setField } = useZodForm({
    initial: category === undefined ? emptyBlogCategoryForm() : toBlogCategoryForm(category),
    schema: blogCategorySchema,
});

useUnsavedChangesWarning(() => form.isDirty);
const guard = useNavigationGuard(() => form.isDirty);

const imageFiles = computed<File[]>({
    get: () => (form.blog_category_image === null ? [] : [form.blog_category_image]),
    set: (files) => setField('blog_category_image', files[0] ?? null),
});

const labels = {
    blog_category_name: 'Category name',
    blog_category_slug: 'Slug',
    blog_category_description: 'Description',
    blog_category_image: 'Category image',
    status: 'Status',
};

const statusOptions = [
    { value: 'active', label: 'Active' },
    { value: 'suspended', label: 'Suspended' },
];

const cancel = (): void => {
    router.visit(category === undefined ? '/blog-categories' : `/blog-categories/${category.uuid}`);
};

const onSubmit = (): void => {
    submit(() => {
        const options = { preserveScroll: true, preserveState: 'errors' as const };

        if (category === undefined) {
            form.post('/blog-categories', options);

            return;
        }

        form.put(`/blog-categories/${category.uuid}`, options);
    });
};
</script>

<template>
    <form
        :class="cn('mx-auto flex max-w-5xl flex-col gap-6', className)"
        novalidate
        :inert="form.processing"
        @submit.prevent="onSubmit"
    >
        <FormErrorSummary :errors="errors" :labels="labels" :submit-attempts="submitAttempts" />

        <Card>
            <CardHeader>
                <CardTitle>Category details</CardTitle>
                <CardDescription>
                    The name and slug identify this category in the admin and public blog.
                </CardDescription>
            </CardHeader>
            <CardContent class="grid gap-5 lg:grid-cols-2">
                <TextField
                    label="Category name"
                    name="blog_category_name"
                    hint="A unique, reader-facing name."
                    required
                    maxlength="150"
                    :autofocus="!editing"
                    :disabled="form.processing"
                    :model-value="form.blog_category_name"
                    :error="errors.blog_category_name"
                    @update:model-value="setField('blog_category_name', $event)"
                    @blur="touch('blog_category_name')"
                />
                <TextField
                    label="Slug"
                    name="blog_category_slug"
                    :hint="
                        editing
                            ? 'Leave blank to keep the current slug.'
                            : 'Leave blank to generate it from the name.'
                    "
                    maxlength="180"
                    autocapitalize="none"
                    :disabled="form.processing"
                    :model-value="form.blog_category_slug"
                    :error="errors.blog_category_slug"
                    @update:model-value="setField('blog_category_slug', $event)"
                    @blur="touch('blog_category_slug')"
                />
                <div class="lg:col-span-2">
                    <TextareaField
                        label="Description"
                        name="blog_category_description"
                        hint="Optional summary shown with this category."
                        :rows="5"
                        :disabled="form.processing"
                        :model-value="form.blog_category_description"
                        :error="errors.blog_category_description"
                        @update:model-value="setField('blog_category_description', $event)"
                        @blur="touch('blog_category_description')"
                    />
                </div>
                <SelectField
                    label="Status"
                    name="status"
                    hint="Suspended categories stay in the admin but are hidden from public reads."
                    required
                    :options="statusOptions"
                    :disabled="form.processing"
                    :model-value="form.status"
                    :error="errors.status"
                    @update:model-value="
                        setField('status', $event === 'suspended' ? 'suspended' : 'active')
                    "
                    @blur="touch('status')"
                />
            </CardContent>
        </Card>

        <Card>
            <CardHeader>
                <CardTitle>Category image</CardTitle>
                <CardDescription>
                    Upload a replacement to change the current image. Existing images are kept until
                    a new file is saved.
                </CardDescription>
            </CardHeader>
            <CardContent class="flex flex-col gap-4">
                <img
                    v-if="category?.image_url"
                    :src="category.image_url"
                    :alt="`${category.blog_category_name} category`"
                    class="size-28 rounded-lg object-cover"
                />
                <ImageDropzone
                    v-model:files="imageFiles"
                    label="Category image"
                    name="blog_category_image"
                    accept="image/jpeg,image/png,image/webp"
                    hint="JPEG, PNG or WebP · up to 2 MB. The server validates dimensions and re-encodes the image."
                    :error="errors.blog_category_image"
                    :disabled="form.processing"
                    @blur="touch('blog_category_image')"
                />
            </CardContent>
        </Card>

        <StickyFormBar
            :summary="`${form.blog_category_name || 'New category'} · ${form.status}`"
            :is-dirty="form.isDirty"
            :processing="form.processing"
            :submit-label="editing ? 'Save category' : 'Create category'"
            cancel-label="Cancel"
            :idle-label="editing ? 'Category loaded' : 'New category'"
            idle-tone="neutral"
            :processing-label="editing ? 'Saving…' : 'Creating…'"
            @cancel="cancel"
        />
    </form>

    <UnsavedChangesDialog :guard="guard" />
</template>
