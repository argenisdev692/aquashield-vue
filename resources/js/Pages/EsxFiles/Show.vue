<script setup lang="ts">
/** The detail of an ESX file. It also opens a deleted one, so its owner can restore it. */
import { computed, shallowRef } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import { ArrowLeft, Download, Pencil, RotateCcw, Trash2 } from '@lucide/vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import AppButton from '@/Components/Forms/AppButton.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import NotSet from '@/Components/NotSet.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/ui/card';
import { Tag } from '@/Components/ui/tag';
import AppLayout from '@/layouts/AppLayout.vue';
import { formatDateTime } from '@/lib/date';
import { formatBytes } from '@/lib/files';
import { interruptibleWriteHandlers } from '@/lib/inertia-errors';
import AssignmentsPanel from './components/AssignmentsPanel.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const {
    file: detail,
    canUpdate,
    canDelete,
    canRestore,
    canAssign,
    publicAdjusters = [],
} = defineProps<{
    file: Modules.EsxFiles.Data.EsxFileDetailData;
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
    canAssign: boolean;
    /** Sent only when the user may assign. */
    publicAdjusters?: Shared.Application.DTOs.SelectOptionData[];
}>();

const BASE = '/esx-files';
const file = computed(() => detail.data);
const deleted = computed(() => file.value.deleted_at !== null);

const details = computed(() => [
    { label: 'Size', value: formatBytes(file.value.file_size) },
    { label: 'Uploaded by', value: file.value.uploader?.label },
    { label: 'Uploaded', value: formatDateTime(file.value.created_at) },
    { label: 'Updated', value: formatDateTime(file.value.updated_at) },
    ...(deleted.value ? [{ label: 'Deleted', value: formatDateTime(file.value.deleted_at) }] : []),
]);

/* Null means the user may not know who else has the file; the section is left out. */
const assignees = computed(() => file.value.assignees);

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
    router.delete(`${BASE}/${file.value.uuid}`, {
        preserveScroll: true,
        ...interruptibleWriteHandlers((message) => {
            deleteError.value = message;
        }, 'The ESX file could not be deleted. Try again.'),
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
        `${BASE}/${file.value.uuid}/restore`,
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
    <Head :title="file.file_name" />
    <PageHeader :title="file.file_name">
        <template #actions>
            <Button as-child variant="outline">
                <Link :href="BASE">
                    <ArrowLeft class="size-4" aria-hidden="true" />
                    ESX files
                </Link>
            </Button>
            <!-- A signed-link redirect, so a plain link: an Inertia visit cannot follow it. -->
            <Button v-if="!deleted" as-child variant="outline">
                <a :href="`${BASE}/${file.uuid}/download`">
                    <Download class="size-4" aria-hidden="true" />
                    Download
                </a>
            </Button>
            <Button v-if="canUpdate" as-child>
                <Link :href="`${BASE}/${file.uuid}/edit`">
                    <Pencil class="size-4" aria-hidden="true" />
                    Edit
                </Link>
            </Button>
            <AppButton v-if="canRestore" :loading="restorePending" @click="restore">
                <RotateCcw class="size-4" aria-hidden="true" />
                Restore
            </AppButton>
            <Button v-if="canDelete" variant="destructive" @click="askDelete">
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
                <Tag variant="outline" class="uppercase">esx</Tag>
                <Tag v-if="deleted" variant="destructive">Deleted</Tag>
            </CardTitle>
        </CardHeader>
        <CardContent>
            <dl class="grid gap-5 sm:grid-cols-2">
                <div v-for="item in details" :key="item.label">
                    <dt :class="TERM">{{ item.label }}</dt>
                    <dd :class="VALUE">
                        <template v-if="item.value">{{ item.value }}</template>
                        <NotSet v-else />
                    </dd>
                </div>
            </dl>
        </CardContent>
    </Card>

    <AssignmentsPanel
        v-if="canAssign && assignees !== null"
        :key="file.uuid"
        :file-uuid="file.uuid"
        :assignees="assignees"
        :options="publicAdjusters"
    />
    <Card v-else-if="assignees !== null" class="mt-6">
        <CardHeader>
            <CardTitle>Shared with</CardTitle>
        </CardHeader>
        <CardContent>
            <ul v-if="assignees.length > 0" class="flex flex-wrap gap-2">
                <li v-for="adjuster in assignees" :key="adjuster.value">
                    <Tag variant="outline">{{ adjuster.label }}</Tag>
                </li>
            </ul>
            <p v-else class="text-surface-600 dark:text-surface-300 text-sm">
                Not shared with any public adjuster.
            </p>
        </CardContent>
    </Card>

    <CrudDialog
        v-model:open="deleteOpen"
        title="Delete ESX file?"
        description="The file is soft-deleted, and its estimate is kept so it can be restored whole later."
        confirm-label="Delete"
        confirm-variant="destructive"
        :loading="deletePending"
        :error="deleteError"
        @confirm="confirmDelete"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">{{ file.file_name }}</p>
    </CrudDialog>
</template>
