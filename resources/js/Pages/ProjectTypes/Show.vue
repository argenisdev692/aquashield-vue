<script setup lang="ts">
import { computed, shallowRef } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import { ArrowLeft, Pencil, RotateCcw, Trash2 } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import AppButton from '@/Components/Forms/AppButton.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import NotSet from '@/Components/NotSet.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/ui/card';
import { Tag } from '@/Components/ui/tag';
import { formatDateTime } from '@/lib/date';
import { interruptibleWriteHandlers } from '@/lib/inertia-errors';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { projectType, canUpdate, canDelete, canRestore } = defineProps<{
    projectType: Modules.Portfolios.Data.ProjectTypeDetailData;
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
}>();

const record = computed(() => projectType.data);
const deleted = computed(() => record.value.deleted_at !== null);

const details = computed(() => [
    { label: 'Service category', value: record.value.service_category_name },
    { label: 'Added by', value: record.value.created_by },
    { label: 'Description', value: record.value.description, wide: true },
    { label: 'Created', value: formatDateTime(record.value.created_at) },
    { label: 'Updated', value: formatDateTime(record.value.updated_at) },
    ...(deleted.value
        ? [{ label: 'Deleted on', value: formatDateTime(record.value.deleted_at) }]
        : []),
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

const confirmDelete = (): void => {
    if (deletePending.value) {
        return;
    }

    deletePending.value = true;
    actionError.value = null;
    deleteError.value = null;
    router.delete(`/project-types/${record.value.uuid}`, {
        preserveScroll: true,
        ...interruptibleWriteHandlers((message) => {
            deleteError.value = message;
        }, 'The project type could not be deleted. Try again.'),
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
        `/project-types/${record.value.uuid}/restore`,
        {},
        {
            preserveScroll: true,
            ...interruptibleWriteHandlers((message) => {
                actionError.value = message;
            }),
            onFinish: () => {
                restorePending.value = false;
            },
        },
    );
};

const TERM = 'text-surface-600 dark:text-surface-300 text-xs font-medium tracking-wide';
const VALUE = 'mt-1 text-sm break-words whitespace-pre-wrap';
</script>

<template>
    <Head :title="record.title" />
    <PageHeader :title="record.title">
        <template #actions>
            <Button as-child variant="outline">
                <Link href="/project-types">
                    <ArrowLeft class="size-4" aria-hidden="true" />
                    Project types
                </Link>
            </Button>
            <Button v-if="canUpdate && !deleted" as-child>
                <Link :href="`/project-types/${record.uuid}/edit`">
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

    <FormAlert class="mt-4" :message="actionError" />

    <Card class="mt-6">
        <CardHeader>
            <CardTitle class="flex flex-wrap items-center gap-2">
                Details
                <Tag v-if="deleted" variant="destructive">Deleted</Tag>
            </CardTitle>
        </CardHeader>
        <CardContent>
            <dl class="grid gap-5 sm:grid-cols-2">
                <div
                    v-for="detail in details"
                    :key="detail.label"
                    :class="detail.wide ? 'sm:col-span-2' : undefined"
                >
                    <dt :class="TERM">{{ detail.label }}</dt>
                    <dd :class="VALUE">
                        <template v-if="detail.value">{{ detail.value }}</template>
                        <NotSet v-else />
                    </dd>
                </div>
            </dl>
        </CardContent>
    </Card>

    <CrudDialog
        v-model:open="deleteOpen"
        title="Delete project type?"
        description="The project type is soft-deleted and can be restored later. It is kept while active portfolios use it."
        confirm-label="Delete"
        confirm-variant="destructive"
        :loading="deletePending"
        :error="deleteError"
        @confirm="confirmDelete"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">{{ record.title }}</p>
    </CrudDialog>
</template>
