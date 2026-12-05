<script setup lang="ts">
/** The detail screen of every reference catalogue. */
import { computed, shallowRef } from 'vue';
import { Link, router } from '@inertiajs/vue3';
import { ArrowLeft, Pencil, RotateCcw, Trash2 } from '@lucide/vue';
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
import {
    catalogName,
    type CatalogDefinition,
    type CatalogField,
    type CatalogRecord,
} from '../definitions';
import CatalogValue from './CatalogValue.vue';

defineOptions({ inheritAttrs: false });

const { catalog, record, canUpdate, canDelete, canRestore } = defineProps<{
    catalog: CatalogDefinition;
    record: CatalogRecord;
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
}>();

defineSlots<{
    /** Links one catalogue adds to the toolbar. */
    actions?(): unknown;
}>();

const base = `/${catalog.resource}`;
const name = computed(() => catalogName(catalog, record));
const deleted = computed(() => record.deleted_at !== null);

/* An email catalogue's name is itself an address worth linking. */
const nameField: CatalogField = { key: catalog.nameKey, label: catalog.nameLabel, kind: 'email' };

const dates = computed(() => [
    { label: 'Created', value: record.created_at },
    { label: 'Updated', value: record.updated_at },
    ...(deleted.value ? [{ label: 'Deleted', value: record.deleted_at }] : []),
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
    router.delete(`${base}/${record.uuid}`, {
        preserveScroll: true,
        ...interruptibleWriteHandlers((message) => {
            deleteError.value = message;
        }, `The ${catalog.singular} could not be deleted. Try again.`),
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
        `${base}/${record.uuid}/restore`,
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
    <PageHeader :title="name">
        <template #actions>
            <Button as-child variant="outline">
                <Link :href="base">
                    <ArrowLeft class="size-4" aria-hidden="true" />
                    {{ catalog.title }}
                </Link>
            </Button>
            <slot name="actions" />
            <Button v-if="canUpdate && !deleted" as-child>
                <Link :href="`${base}/${record.uuid}/edit`">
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
                <div v-if="catalog.nameKind === 'email'" class="sm:col-span-2">
                    <dt :class="TERM">{{ catalog.nameLabel }}</dt>
                    <dd :class="VALUE"><CatalogValue :field="nameField" :value="name" linked /></dd>
                </div>
                <div
                    v-for="field in catalog.fields"
                    :key="field.key"
                    :class="field.kind === 'textarea' ? 'sm:col-span-2' : undefined"
                >
                    <dt :class="TERM">{{ field.label }}</dt>
                    <dd :class="VALUE">
                        <CatalogValue :field="field" :value="record[field.key]" linked />
                    </dd>
                </div>
                <div v-if="catalog.hasAuthor">
                    <dt :class="TERM">Added by</dt>
                    <dd :class="VALUE">
                        <template v-if="record.created_by">{{ record.created_by }}</template>
                        <NotSet v-else />
                    </dd>
                </div>
                <div v-for="date in dates" :key="date.label">
                    <dt :class="TERM">{{ date.label }}</dt>
                    <dd :class="VALUE">
                        <template v-if="formatDateTime(date.value ?? null)">
                            {{ formatDateTime(date.value ?? null) }}
                        </template>
                        <NotSet v-else />
                    </dd>
                </div>
            </dl>
        </CardContent>
    </Card>

    <CrudDialog
        v-model:open="deleteOpen"
        :title="`Delete ${catalog.singular}?`"
        :description="catalog.deleteNote ?? 'The record is soft-deleted and can be restored later.'"
        confirm-label="Delete"
        confirm-variant="destructive"
        :loading="deletePending"
        :error="deleteError"
        @confirm="confirmDelete"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">{{ name }}</p>
    </CrudDialog>
</template>
