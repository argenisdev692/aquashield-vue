<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import { ArrowLeft, Pencil, RotateCcw, Trash2 } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import AppButton from '@/Components/Forms/AppButton.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/ui/card';
import { Tag, type TagVariant } from '@/Components/ui/tag';
import { formatDateTime } from '@/lib/date';
import { writeFailureHandlers } from '@/lib/inertia-errors';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { category, canUpdate, canDelete, canRestore } = defineProps<{
    category: Modules.Blog.Data.BlogCategoryDetailData;
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
}>();

const record = computed(() => category.data);
const deleted = computed(() => record.value.deleted_at !== null);

const status = computed<{ label: string; variant: TagVariant }>(() => {
    if (deleted.value) {
        return { label: 'Deleted', variant: 'destructive' };
    }

    return record.value.status === 'active'
        ? { label: 'Active', variant: 'success' }
        : { label: 'Suspended', variant: 'warning' };
});

interface Detail {
    label: string;
    value: string;
    valueClass?: string;
    wide?: boolean;
}

const dateDetail = (label: string, value: string | null): Detail => ({
    label,
    value: formatDateTime(value) || '—',
    valueClass: 'tabular-nums',
});

const details = computed<Detail[]>(() => [
    { label: 'Slug', value: record.value.blog_category_slug, valueClass: 'font-mono break-all' },
    { label: 'Posts', value: String(record.value.posts_count), valueClass: 'tabular-nums' },
    { label: 'Created by', value: record.value.created_by ?? '—' },
    {
        label: 'Description',
        value: record.value.blog_category_description ?? 'No description has been added.',
        valueClass: 'whitespace-pre-wrap',
        wide: true,
    },
    dateDetail('Created', record.value.created_at),
    dateDetail('Updated', record.value.updated_at),
    ...(deleted.value ? [dateDetail('Deleted', record.value.deleted_at)] : []),
]);

const deleteOpen = shallowRef(false);
const deletePending = shallowRef(false);
const deleteError = shallowRef<string | null>(null);
const restorePending = shallowRef(false);
const actionError = shallowRef<string | null>(null);

const askDelete = (): void => {
    deleteError.value = null;
    deleteOpen.value = true;
};

/*
 * This route has no validation rules, so permission, missing-row and server
 * failures arrive through the transport callbacks, and the dialog stays open
 * with the message inside it.
 */
const confirmDelete = (): void => {
    if (deletePending.value) {
        return;
    }

    deletePending.value = true;
    actionError.value = null;
    deleteError.value = null;
    router.delete(`/blog-categories/${record.value.uuid}`, {
        preserveScroll: true,
        ...writeFailureHandlers((message) => {
            deleteError.value = message;
        }, 'The category could not be deleted. Try again.'),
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
        `/blog-categories/${record.value.uuid}/restore`,
        {},
        {
            preserveScroll: true,
            ...writeFailureHandlers((message) => {
                actionError.value = message;
            }),
            onFinish: () => {
                restorePending.value = false;
            },
        },
    );
};
</script>

<template>
    <Head :title="`${record.blog_category_name} · Blog category`" />
    <PageHeader :title="record.blog_category_name">
        <template #actions>
            <Button as-child variant="outline">
                <Link href="/blog-categories">
                    <ArrowLeft class="size-4" aria-hidden="true" />
                    Categories
                </Link>
            </Button>
            <Button v-if="canUpdate && !deleted" as-child>
                <Link :href="`/blog-categories/${record.uuid}/edit`">
                    <Pencil class="size-4" aria-hidden="true" />
                    Edit
                </Link>
            </Button>
            <AppButton v-if="canRestore && deleted" :loading="restorePending" @click="restore">
                <RotateCcw class="size-4" aria-hidden="true" />
                Restore
            </AppButton>
            <Button v-if="canDelete && !deleted" variant="destructive" @click="askDelete">
                <Trash2 class="size-4" aria-hidden="true" />
                Delete
            </Button>
        </template>
    </PageHeader>

    <p
        v-if="actionError"
        role="alert"
        class="border-aq-danger/40 bg-aq-danger/5 text-aq-danger-strong mt-4 rounded-lg border px-3 py-2 text-sm"
    >
        {{ actionError }}
    </p>

    <Card class="mt-6">
        <CardHeader>
            <CardTitle class="flex flex-wrap items-center gap-2">
                {{ record.blog_category_name }}
                <Tag :variant="status.variant">{{ status.label }}</Tag>
            </CardTitle>
        </CardHeader>
        <CardContent class="grid gap-6 lg:grid-cols-[12rem_1fr]">
            <img
                v-if="record.image_url"
                :src="record.image_url"
                :alt="`${record.blog_category_name} category`"
                class="aspect-square w-full rounded-lg object-cover"
            />
            <dl class="grid gap-5 sm:grid-cols-2">
                <div
                    v-for="detail in details"
                    :key="detail.label"
                    :class="detail.wide ? 'sm:col-span-2' : undefined"
                >
                    <dt
                        class="text-surface-500 dark:text-surface-300 text-xs font-medium tracking-wide"
                    >
                        {{ detail.label }}
                    </dt>
                    <dd class="mt-1 text-sm" :class="detail.valueClass">{{ detail.value }}</dd>
                </div>
            </dl>
        </CardContent>
    </Card>

    <CrudDialog
        v-model:open="deleteOpen"
        :title="`Delete ${record.blog_category_name}?`"
        description="The category is soft-deleted and can be restored later. Public blog reads stop immediately."
        confirm-label="Delete category"
        confirm-variant="destructive"
        :loading="deletePending"
        :error="deleteError"
        @confirm="confirmDelete"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">
            {{ record.blog_category_slug }}
        </p>
    </CrudDialog>
</template>
