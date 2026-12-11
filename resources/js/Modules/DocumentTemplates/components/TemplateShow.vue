<script setup lang="ts">
/** The detail screen of the three template kinds. It also shows deleted templates, to restore them. */
import { computed, shallowRef } from 'vue';
import { Link, router } from '@inertiajs/vue3';
import { ArrowLeft, Download, FileText, Pencil, RotateCcw, Trash2 } from '@lucide/vue';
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
import { hasPdfPreview, templateOwner, type TemplateKindDefinition } from '../kinds';

defineOptions({ inheritAttrs: false });

const { kind, template, canUpdate, canDelete, canRestore } = defineProps<{
    kind: TemplateKindDefinition;
    template: Modules.DocumentTemplates.Data.DocumentTemplateData;
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
}>();

const base = `/${kind.resource}`;
const deleted = computed(() => template.deleted_at !== null);
const owner = computed(() => templateOwner(kind, template));

const details = computed(() => [
    { label: 'Type', value: template.template_type },
    ...(kind.owner === null ? [] : [{ label: kind.owner.label, value: owner.value?.label }]),
    { label: 'Description', value: template.template_description, wide: true },
    { label: 'File', value: template.file_name },
    { label: 'Uploaded by', value: template.uploaded_by_name },
    { label: 'Created', value: formatDateTime(template.created_at) },
    { label: 'Updated', value: formatDateTime(template.updated_at) },
    ...(deleted.value ? [{ label: 'Deleted', value: formatDateTime(template.deleted_at) }] : []),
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
    router.delete(`${base}/${template.uuid}`, {
        preserveScroll: true,
        ...interruptibleWriteHandlers((message) => {
            deleteError.value = message;
        }, `The ${kind.singular} could not be deleted. Try again.`),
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
        `${base}/${template.uuid}/restore`,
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
    <PageHeader :title="template.template_name">
        <template #actions>
            <Button as-child variant="outline">
                <Link :href="base">
                    <ArrowLeft class="size-4" aria-hidden="true" />
                    {{ kind.title }}
                </Link>
            </Button>
            <!-- A signed-link redirect, so a plain link: an Inertia visit cannot follow it. -->
            <Button v-if="!deleted" as-child variant="outline">
                <a :href="`${base}/${template.uuid}/download`">
                    <Download class="size-4" aria-hidden="true" />
                    Download
                </a>
            </Button>
            <Button v-if="!deleted && hasPdfPreview(template)" as-child variant="outline">
                <a :href="`${base}/${template.uuid}/pdf`" target="_blank" rel="noopener noreferrer">
                    <FileText class="size-4" aria-hidden="true" />
                    Preview PDF
                    <span class="sr-only">(opens in a new tab)</span>
                </a>
            </Button>
            <Button v-if="canUpdate" as-child>
                <Link :href="`${base}/${template.uuid}/edit`">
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
                <Tag variant="outline" class="uppercase">{{ template.file_extension }}</Tag>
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
        :title="`Delete ${kind.singular}?`"
        :description="kind.deleteNote"
        confirm-label="Delete"
        confirm-variant="destructive"
        :loading="deletePending"
        :error="deleteError"
        @confirm="confirmDelete"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">{{ template.template_name }}</p>
    </CrudDialog>
</template>
