<script setup lang="ts">
/** The package gallery. The URL owns search, status, dates and page. */
import { computed, shallowRef, watch } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import {
    CalendarClock,
    Download,
    Eye,
    FileText,
    Plus,
    RefreshCw,
    RotateCcw,
    Sparkles,
    Trash2,
} from '@lucide/vue';
import { useDocumentVisibility, useIntervalFn } from '@vueuse/core';
import AppLayout from '@/layouts/AppLayout.vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import DateField from '@/Components/Forms/DateField.vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/ui/card';
import { Checkbox } from '@/Components/ui/checkbox';
import { Tag, type TagVariant } from '@/Components/ui/tag';
import { formatDateTime } from '@/lib/date';
import { writeFailureHandlers } from '@/lib/inertia-errors';
import { useSocialMediaExport } from '@/Modules/SocialMedia/composables/useSocialMediaExport';
import { useSocialMediaList } from '@/Modules/SocialMedia/composables/useSocialMediaList';
import {
    filterStatusOptions,
    statusLabel,
    statusVariant,
} from '@/Modules/SocialMedia/schemas/socialMedia';

defineOptions({ layout: AppLayout, inheritAttrs: false });

type ContentRow = Modules.SocialMedia.Application.DTOs.SocialMediaContentListItemData;

const {
    content,
    canCreate,
    canView,
    canDelete,
    canRestore,
    canPublish,
    canExport,
    canBulkDelete,
    canBulkRestore,
} = defineProps<{
    content: Modules.SocialMedia.Application.DTOs.SocialMediaContentCollectionData;
    canCreate: boolean;
    canView: boolean;
    canDelete: boolean;
    canRestore: boolean;
    canPublish: boolean;
    canExport: boolean;
    canBulkDelete: boolean;
    canBulkRestore: boolean;
}>();

const {
    filters,
    exportFilters,
    pending: listPending,
    error: listError,
    applyFilters,
    clearFilters,
    setPage,
    refresh,
} = useSocialMediaList();

/* The drafts follow the URL, never the other way around. */
const search = shallowRef('');
const status = shallowRef('');
const dateFrom = shallowRef('');
const dateTo = shallowRef('');
const filterError = shallowRef<string | null>(null);

const resetDrafts = (): void => {
    search.value = filters.value.search;
    status.value = filters.value.status;
    dateFrom.value = filters.value.dateFrom;
    dateTo.value = filters.value.dateTo;
};
const filterKey = computed(() =>
    [filters.value.search, filters.value.status, filters.value.dateFrom, filters.value.dateTo].join(
        '|',
    ),
);
watch(filterKey, resetDrafts, { immediate: true });

const apply = (): void => {
    if (dateFrom.value !== '' && dateTo.value !== '' && dateFrom.value > dateTo.value) {
        filterError.value = 'The start date must be on or before the end date.';

        return;
    }

    filterError.value = null;
    applyFilters({
        search: search.value,
        status: status.value,
        dateFrom: dateFrom.value,
        dateTo: dateTo.value,
    });
};

const clear = (): void => {
    search.value = '';
    status.value = '';
    dateFrom.value = '';
    dateTo.value = '';
    filterError.value = null;
    clearFilters();
};

/* Cards in generation refresh themselves while the tab is visible. */
const visibility = useDocumentVisibility();
useIntervalFn(() => {
    const generating = content.data.some((row) => row.status === 'generating' && !row.is_suspended);

    if (
        generating &&
        visibility.value === 'visible' &&
        !listPending.value &&
        listError.value === null
    ) {
        refresh();
    }
}, 15_000);

const {
    queuePdf,
    isQueueing,
    queueError,
    record: exportRecord,
    statusError: exportStatusError,
    retryStatus,
    download,
    downloading,
    downloadError,
} = useSocialMediaExport();
const exportInFlight = computed(
    () => exportRecord.value?.status === 'queued' || exportRecord.value?.status === 'processing',
);
const exportVariant = computed<TagVariant>(() => {
    if (exportRecord.value?.status === 'completed') {
        return 'success';
    }

    return exportRecord.value?.status === 'failed' ? 'destructive' : 'default';
});

const selected = shallowRef<ReadonlySet<string>>(new Set());
const canSelect = computed(() => canBulkDelete || canBulkRestore);
watch([() => content.meta.current_page, filterKey], () => {
    selected.value = new Set();
});

const toggle = (uuid: string, checked: boolean): void => {
    const next = new Set(selected.value);

    if (checked) {
        next.add(uuid);
    } else {
        next.delete(uuid);
    }

    selected.value = next;
};

type RowAction = 'publish' | 'delete' | 'restore';

const target = shallowRef<{ row: ContentRow; action: RowAction } | null>(null);
const bulkAction = shallowRef<'delete' | 'restore' | null>(null);
const writing = shallowRef(false);
const writeError = shallowRef<string | null>(null);

const options = (fallback: string) => {
    writing.value = true;
    writeError.value = null;

    return {
        preserveScroll: true,
        ...writeFailureHandlers((message) => {
            writeError.value = message;
        }, fallback),
        onSuccess: () => {
            target.value = null;
            bulkAction.value = null;
            selected.value = new Set();
        },
        onFinish: () => {
            writing.value = false;
        },
    };
};

const openAction = (row: ContentRow, action: RowAction): void => {
    writeError.value = null;
    target.value = { row, action };
};

const openBulk = (action: 'delete' | 'restore'): void => {
    writeError.value = null;
    bulkAction.value = action;
};

const confirmAction = (): void => {
    if (target.value === null || writing.value) {
        return;
    }

    const { row, action } = target.value;
    const visit = options('The action could not be completed.');

    if (action === 'publish') {
        router.post(`/social-media/${row.uuid}/publish`, { confirm: true }, visit);
    } else if (action === 'restore') {
        router.post(`/social-media/${row.uuid}/restore`, {}, visit);
    } else {
        router.delete(`/social-media/${row.uuid}`, visit);
    }
};

const confirmBulk = (): void => {
    if (bulkAction.value === null || selected.value.size === 0 || writing.value) {
        return;
    }

    router.post(
        `/social-media/bulk-${bulkAction.value}`,
        { uuids: [...selected.value] },
        options('The bulk action failed.'),
    );
};

const COPY = {
    publish: {
        verb: 'Publish',
        description:
            'Publishing makes the package publicly visible. Confirm that the copy, artwork and CTA were reviewed.',
    },
    restore: {
        verb: 'Restore',
        description: 'The package returns to the active list with its previous status.',
    },
    delete: {
        verb: 'Suspend',
        description:
            'The package is soft-deleted and removed from the public feed. It can be restored later.',
    },
} as const;

const dated = (row: ContentRow): string => {
    if (row.published_at !== null) {
        return `Published ${formatDateTime(row.published_at)}`;
    }

    return row.scheduled_at !== null
        ? `Scheduled ${formatDateTime(row.scheduled_at)}`
        : `Created ${formatDateTime(row.created_at)}`;
};

const MUTED = 'text-surface-500 dark:text-surface-400 text-xs';
const ERROR = 'text-aq-danger-strong text-xs';
</script>

<template>
    <Head title="Social media" />
    <PageHeader
        title="Social media"
        subtitle="AI-born content packages with an independent quality gate. Review, schedule and publish from here."
    >
        <template v-if="canCreate" #actions>
            <Button as-child size="header">
                <Link href="/social-media/create">
                    <Sparkles class="size-4" aria-hidden="true" />
                    New content
                </Link>
            </Button>
        </template>
    </PageHeader>

    <div class="mt-6 flex flex-col gap-6">
        <Card>
            <CardHeader>
                <CardTitle>Find a package</CardTitle>
            </CardHeader>
            <CardContent>
                <form
                    class="grid items-end gap-3 md:grid-cols-[minmax(0,1fr)_14rem_auto]"
                    @submit.prevent="apply"
                >
                    <TextField
                        v-model="search"
                        label="Search social media content"
                        name="search"
                        placeholder="Search topic or headline…"
                        :disabled="listPending"
                    />
                    <SelectField
                        label="Status"
                        name="status"
                        placeholder="Any status"
                        :options="filterStatusOptions"
                        :disabled="listPending"
                        :model-value="status || null"
                        @update:model-value="status = String($event ?? '')"
                    />
                    <div class="flex flex-wrap items-end gap-2">
                        <Button type="submit" variant="outline" :disabled="listPending">
                            Filter
                        </Button>
                        <Button variant="ghost" :disabled="listPending" @click="clear">
                            Clear
                        </Button>
                        <Button variant="ghost" :disabled="listPending" @click="refresh">
                            <RefreshCw class="size-3.5" aria-hidden="true" />
                            Refresh
                        </Button>
                    </div>
                    <div class="grid gap-3 sm:grid-cols-2 md:col-span-3">
                        <DateField
                            label="Created from"
                            name="date_from"
                            :disabled="listPending"
                            :model-value="dateFrom || null"
                            @update:model-value="dateFrom = $event ?? ''"
                        />
                        <DateField
                            label="Created to"
                            name="date_to"
                            :disabled="listPending"
                            :model-value="dateTo || null"
                            @update:model-value="dateTo = $event ?? ''"
                        />
                    </div>
                </form>

                <p
                    v-if="filterError ?? listError"
                    role="alert"
                    class="text-aq-danger-strong mt-3 text-sm"
                >
                    {{ filterError ?? listError }}
                </p>

                <div
                    v-if="canExport"
                    class="border-aq-content-line mt-3 flex flex-wrap items-center gap-2 border-t pt-3"
                >
                    <Button
                        variant="outline"
                        size="sm"
                        :disabled="isQueueing || exportInFlight"
                        @click="queuePdf(exportFilters)"
                    >
                        <FileText class="size-3.5" aria-hidden="true" />
                        {{ isQueueing ? 'Queueing…' : 'Queue PDF' }}
                    </Button>
                    <Button
                        v-for="format in ['csv', 'xlsx'] as const"
                        :key="format"
                        variant="outline"
                        size="sm"
                        :disabled="downloading !== null || listPending"
                        @click="download(format, exportFilters)"
                    >
                        {{ format.toUpperCase() }}{{ downloading === format ? '…' : '' }}
                    </Button>
                    <p v-if="downloadError" role="alert" :class="ERROR">{{ downloadError }}</p>
                    <p v-if="queueError" role="alert" :class="ERROR">{{ queueError.message }}</p>

                    <div role="status" aria-live="polite" class="flex flex-wrap items-center gap-2">
                        <template v-if="exportRecord">
                            <Tag :variant="exportVariant">PDF {{ exportRecord.status }}</Tag>
                            <Button
                                v-if="exportRecord.status === 'completed'"
                                as-child
                                size="sm"
                                variant="outline"
                            >
                                <a
                                    :href="`/social-media/exports/${exportRecord.uuid}/download`"
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    <Download class="size-3.5" aria-hidden="true" />
                                    Download PDF
                                </a>
                            </Button>
                            <p v-if="exportRecord.error !== null" role="alert" :class="ERROR">
                                {{ exportRecord.error }}
                            </p>
                        </template>
                        <div v-if="exportStatusError" class="flex flex-wrap items-center gap-2">
                            <p role="alert" :class="ERROR">{{ exportStatusError }}</p>
                            <Button size="sm" variant="outline" @click="retryStatus">Retry</Button>
                        </div>
                    </div>
                </div>
            </CardContent>
        </Card>

        <Card v-if="selected.size > 0 && canSelect">
            <CardContent class="flex flex-wrap items-center justify-between gap-3 py-3">
                <p class="text-surface-900 dark:text-surface-0 text-sm font-medium">
                    {{ selected.size }} selected
                </p>
                <div class="flex flex-wrap items-center gap-2">
                    <Button
                        v-if="canBulkDelete"
                        size="sm"
                        variant="destructive"
                        @click="openBulk('delete')"
                    >
                        Suspend selected
                    </Button>
                    <Button
                        v-if="canBulkRestore"
                        size="sm"
                        variant="outline"
                        @click="openBulk('restore')"
                    >
                        Restore selected
                    </Button>
                    <Button size="sm" variant="ghost" @click="selected = new Set()">
                        Clear selection
                    </Button>
                </div>
            </CardContent>
        </Card>

        <Card v-if="content.data.length === 0">
            <CardContent class="flex flex-col items-center gap-3 py-12 text-center">
                <Sparkles class="text-aq-accent size-8" aria-hidden="true" />
                <p class="text-surface-900 dark:text-surface-0 font-medium">
                    No social media packages match this view.
                </p>
                <p class="text-surface-600 dark:text-surface-300 max-w-prose text-sm">
                    Generate the first package from an idea, or clear the filters to see the
                    existing content.
                </p>
                <Button v-if="canCreate" as-child>
                    <Link href="/social-media/create">
                        <Plus class="size-4" aria-hidden="true" />
                        Create content
                    </Link>
                </Button>
            </CardContent>
        </Card>

        <div
            v-else
            class="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
            :aria-busy="listPending || undefined"
        >
            <Card v-for="row in content.data" :key="row.uuid" class="flex flex-col">
                <img
                    v-if="row.cover_image_url !== null"
                    :src="row.cover_image_url"
                    :alt="`Cover artwork for ${row.topic}`"
                    loading="lazy"
                    decoding="async"
                    class="aspect-video w-full object-cover"
                />
                <div
                    v-else
                    class="bg-surface-100 dark:bg-surface-800 flex aspect-video items-center justify-center"
                    aria-hidden="true"
                >
                    <Sparkles class="text-surface-400 size-6" />
                </div>
                <CardHeader class="gap-2">
                    <div class="flex flex-wrap items-center gap-2">
                        <Tag
                            :variant="row.is_suspended ? 'destructive' : statusVariant(row.status)"
                        >
                            {{ row.is_suspended ? 'Suspended' : statusLabel(row.status) }}
                        </Tag>
                        <Tag v-if="row.quality_warning && !row.is_suspended" variant="warning">
                            Quality warning
                        </Tag>
                        <Tag v-if="row.all_scores_pass && !row.is_suspended" variant="success">
                            Scores passed
                        </Tag>
                        <span :class="MUTED">
                            {{ row.funnel_stage.toUpperCase() }} · {{ row.language }}
                        </span>
                        <Checkbox
                            v-if="canSelect"
                            class="ml-auto"
                            :model-value="selected.has(row.uuid)"
                            :aria-label="`Select ${row.topic}`"
                            @update:model-value="toggle(row.uuid, $event === true)"
                        />
                    </div>
                    <CardTitle as="h3" :title="row.topic" class="line-clamp-3 text-base">
                        {{ row.topic }}
                    </CardTitle>
                    <p :class="MUTED">
                        {{
                            row.overall_score_avg === null
                                ? 'Not scored yet'
                                : `Score ${row.overall_score_avg}/100`
                        }}
                        <template v-if="row.author_name !== null">· {{ row.author_name }}</template>
                    </p>
                </CardHeader>
                <CardContent class="mt-auto flex flex-col gap-3">
                    <div class="flex items-center gap-2" :class="MUTED">
                        <CalendarClock class="size-3.5" aria-hidden="true" />
                        {{ dated(row) }}
                    </div>
                    <div class="flex flex-wrap gap-2">
                        <Button
                            v-if="canView && !row.is_suspended"
                            as-child
                            size="sm"
                            variant="outline"
                        >
                            <Link
                                :href="`/social-media/${row.uuid}/edit`"
                                :aria-label="`Review ${row.topic}`"
                            >
                                <Eye class="size-3.5" aria-hidden="true" />
                                Review
                            </Link>
                        </Button>
                        <Button
                            v-if="
                                canPublish &&
                                !row.is_suspended &&
                                (row.status === 'ready' || row.status === 'needs_review')
                            "
                            size="sm"
                            :aria-label="`Publish ${row.topic}`"
                            @click="openAction(row, 'publish')"
                        >
                            Publish
                        </Button>
                        <Button
                            v-if="canRestore && row.is_suspended"
                            size="sm"
                            variant="outline"
                            :aria-label="`Restore ${row.topic}`"
                            @click="openAction(row, 'restore')"
                        >
                            <RotateCcw class="size-3.5" aria-hidden="true" />
                            Restore
                        </Button>
                        <Button
                            v-if="canDelete && !row.is_suspended"
                            size="sm"
                            variant="destructive"
                            :aria-label="`Suspend ${row.topic}`"
                            @click="openAction(row, 'delete')"
                        >
                            <Trash2 class="size-3.5" aria-hidden="true" />
                            Suspend
                        </Button>
                    </div>
                </CardContent>
            </Card>
        </div>

        <div v-if="content.meta.last_page > 1" class="flex items-center justify-between gap-3">
            <p class="text-surface-600 dark:text-surface-300 text-sm">
                Page {{ content.meta.current_page }} of {{ content.meta.last_page }} ·
                {{ content.meta.total }} packages
            </p>
            <div class="flex gap-2">
                <Button
                    variant="outline"
                    size="sm"
                    :disabled="listPending || content.meta.current_page <= 1"
                    @click="setPage(content.meta.current_page - 1)"
                >
                    Previous
                </Button>
                <Button
                    variant="outline"
                    size="sm"
                    :disabled="listPending || content.meta.current_page >= content.meta.last_page"
                    @click="setPage(content.meta.current_page + 1)"
                >
                    Next
                </Button>
            </div>
        </div>
    </div>

    <CrudDialog
        :open="bulkAction !== null"
        :title="`${bulkAction === 'restore' ? 'Restore' : 'Suspend'} ${selected.size} packages?`"
        :description="
            bulkAction === 'restore'
                ? 'The selected packages return to the active list with their previous status.'
                : 'The selected packages are soft-deleted and removed from the public feed. They can be restored later.'
        "
        :confirm-label="bulkAction === 'restore' ? 'Restore selected' : 'Suspend selected'"
        :confirm-variant="bulkAction === 'delete' ? 'destructive' : 'default'"
        :loading="writing"
        :error="writeError"
        @update:open="(next) => !next && (bulkAction = null)"
        @confirm="confirmBulk"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">
            Only rows that match the action are affected.
        </p>
    </CrudDialog>

    <CrudDialog
        :open="target !== null"
        :title="
            target ? `${COPY[target.action].verb} “${target.row.topic}”?` : 'Confirm the action'
        "
        :description="target ? COPY[target.action].description : undefined"
        :confirm-label="target ? COPY[target.action].verb : 'Confirm'"
        :confirm-variant="target?.action === 'delete' ? 'destructive' : 'default'"
        :loading="writing"
        :error="writeError"
        @update:open="(next) => !next && (target = null)"
        @confirm="confirmAction"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">
            The action is recorded in the social media audit log.
        </p>
    </CrudDialog>
</template>
