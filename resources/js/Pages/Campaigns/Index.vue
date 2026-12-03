<script setup lang="ts">
/** The campaign gallery. The URL owns search, status and page. */
import { computed, shallowRef, watch } from 'vue';
import { Head, Link, router, usePage } from '@inertiajs/vue3';
import { ArrowUpRight, FileDown, Plus, RotateCcw, Trash2 } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import DataTableRowActions, {
    type DataTableRowAction,
} from '@/Components/DataTable/DataTableRowActions.vue';
import ExportMenu from '@/Components/DataTable/ExportMenu.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { Checkbox } from '@/Components/ui/checkbox';
import { Tag } from '@/Components/ui/tag';
import { formatDateTime } from '@/lib/date';
import { writeFailureHandlers } from '@/lib/inertia-errors';
import CampaignStatusTag from '@/Modules/Campaigns/components/CampaignStatusTag.vue';
import { useCampaignDownloads } from '@/Modules/Campaigns/composables/useCampaignDownloads';
import { buildCampaignListUrl } from '@/Modules/Campaigns/listParams';
import type { CampaignIndexRow } from '@/Modules/Campaigns/types';
import CampaignFilters from './components/CampaignFilters.vue';
import CampaignPager from './components/CampaignPager.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { campaigns, filters } = defineProps<{
    campaigns: {
        data: CampaignIndexRow[];
        current_page: number;
        last_page: number;
        total: number;
        links: { url: string | null; label: string; active: boolean }[];
    };
    filters: { search: string | null; status: string | null };
}>();

const page = usePage();
const search = computed(() => filters.search ?? '');
const status = computed(() => filters.status ?? '');
const hasFilters = computed(() => search.value !== '' || status.value !== '');

/* Typed against the generated union, so renaming a permission fails the type check. */
const allows = (permission: Shared.Domain.Enums.Permission): boolean =>
    (page.props.authPermissions ?? []).includes(permission);

const canBulkDelete = computed(() => allows('BULK_DELETE_CAMPAIGNS'));
const canBulkRestore = computed(() => allows('BULK_RESTORE_CAMPAIGNS'));

const linkByLabel = (label: string): string | null =>
    campaigns.links.find((link) => link.label.toLowerCase().includes(label))?.url ?? null;

const applyFilters = (patch: { search?: string; status?: string }): void => {
    router.get(
        buildCampaignListUrl(page.url, patch),
        {},
        { preserveScroll: true, preserveState: true },
    );
};

const clearFilters = (): void => applyFilters({ search: '', status: '' });

const selected = shallowRef<ReadonlySet<string>>(new Set());

/* Selection is page-scoped: never send an id picked on a previous view. */
watch(
    () => [campaigns.current_page, filters.search, filters.status],
    () => {
        selected.value = new Set();
    },
);

const toggle = (uuid: string, checked: boolean): void => {
    const next = new Set(selected.value);

    if (checked) {
        next.add(uuid);
    } else {
        next.delete(uuid);
    }

    selected.value = next;
};

const pendingDelete = shallowRef<CampaignIndexRow | null>(null);
const bulkAction = shallowRef<'delete' | 'restore' | null>(null);
const writing = shallowRef(false);
const actionError = shallowRef<string | null>(null);

const options = (onSuccess?: () => void) => {
    writing.value = true;
    actionError.value = null;

    return {
        preserveScroll: true,
        ...writeFailureHandlers((message) => {
            actionError.value = message;
        }),
        onSuccess,
        onFinish: () => {
            writing.value = false;
        },
    };
};

const confirmDelete = (): void => {
    const target = pendingDelete.value;

    if (target !== null && !writing.value) {
        router.delete(
            `/campaigns/${target.uuid}`,
            options(() => {
                pendingDelete.value = null;
            }),
        );
    }
};

const restore = (uuid: string): void => {
    if (!writing.value) {
        router.post(`/campaigns/${uuid}/restore`, {}, options());
    }
};

const runBulk = (): void => {
    if (bulkAction.value === null || selected.value.size === 0 || writing.value) {
        return;
    }

    router.post(
        `/campaigns/${bulkAction.value === 'delete' ? 'bulk-delete' : 'bulk-restore'}`,
        { uuids: [...selected.value] },
        options(() => {
            bulkAction.value = null;
            selected.value = new Set();
        }),
    );
};

const askBulk = (action: 'delete' | 'restore'): void => {
    actionError.value = null;
    bulkAction.value = action;
};

const {
    pending: downloading,
    error: downloadError,
    exportCampaigns,
    downloadReport,
} = useCampaignDownloads();

const actionsFor = (campaign: CampaignIndexRow): DataTableRowAction[] => {
    const live = campaign.deletedAt === null;

    return [
        ...(!live && allows('RESTORE_CAMPAIGNS')
            ? [{ label: 'Restore', icon: RotateCcw, onSelect: () => restore(campaign.uuid) }]
            : []),
        ...(live && allows('DELETE_CAMPAIGNS')
            ? [
                  {
                      label: 'Suspend',
                      icon: Trash2,
                      destructive: true,
                      onSelect: () => {
                          actionError.value = null;
                          pendingDelete.value = campaign;
                      },
                  },
              ]
            : []),
        ...(allows('VIEW_CAMPAIGNS')
            ? [
                  {
                      label: 'Download report',
                      icon: FileDown,
                      onSelect: () => {
                          if (downloading.value === null) {
                              downloadReport(campaign.uuid);
                          }
                      },
                  },
              ]
            : []),
    ];
};
</script>

<template>
    <Head title="Campaigns" />
    <PageHeader
        title="AI Campaign Studio"
        subtitle="Brief → script → storyboard → assets → video. Every expensive stage waits for your approval."
    >
        <template #actions>
            <ExportMenu
                v-if="allows('EXPORT_CAMPAIGNS')"
                :formats="['csv', 'xlsx', 'pdf']"
                :exporting="downloading === 'export' ? 'export' : null"
                @select="exportCampaigns({ search, status }, $event)"
            />
            <Button as-child size="header">
                <Link href="/campaigns/create">
                    <Plus class="size-4" aria-hidden="true" />
                    New campaign
                </Link>
            </Button>
        </template>
    </PageHeader>

    <div class="mt-4 flex flex-col gap-4">
        <CampaignFilters
            :search="search"
            :status="status"
            :has-filters="hasFilters"
            @apply="applyFilters"
            @clear="clearFilters"
        />

        <p
            v-for="message in [downloadError, actionError].filter(Boolean)"
            :key="message!"
            role="alert"
            class="border-aq-danger/40 bg-aq-danger/5 text-aq-danger-strong rounded-lg border px-3 py-2 text-sm"
        >
            {{ message }}
        </p>

        <p class="text-surface-600 dark:text-surface-300 text-sm">
            {{ campaigns.total }} {{ campaigns.total === 1 ? 'campaign' : 'campaigns' }}
            {{ hasFilters ? 'match the current view.' : 'in the workspace.' }}
        </p>

        <Card v-if="selected.size > 0">
            <CardContent class="flex flex-wrap items-center justify-between gap-3 py-3">
                <p class="text-surface-900 dark:text-surface-0 text-sm font-medium">
                    {{ selected.size }} selected
                </p>
                <div class="flex flex-wrap gap-2">
                    <Button
                        v-if="canBulkDelete"
                        variant="destructive"
                        size="sm"
                        @click="askBulk('delete')"
                    >
                        Suspend selected
                    </Button>
                    <Button
                        v-if="canBulkRestore"
                        variant="outline"
                        size="sm"
                        @click="askBulk('restore')"
                    >
                        Restore selected
                    </Button>
                    <Button variant="ghost" size="sm" @click="selected = new Set()">Clear</Button>
                </div>
            </CardContent>
        </Card>

        <Card v-if="campaigns.data.length === 0">
            <CardHeader>
                <CardTitle>
                    {{ hasFilters ? 'No campaigns match these filters' : 'No campaigns yet' }}
                </CardTitle>
                <CardDescription>
                    {{
                        hasFilters
                            ? 'Clear the filters to see the full workspace.'
                            : 'Start with the Houston storm-damage brief, review the AI script, then approve the assets and the video clips.'
                    }}
                </CardDescription>
            </CardHeader>
            <CardContent>
                <Button v-if="hasFilters" @click="clearFilters">Clear filters</Button>
                <Button v-else as-child>
                    <Link href="/campaigns/create">Create the first campaign</Link>
                </Button>
            </CardContent>
        </Card>

        <div v-else class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <Card v-for="campaign in campaigns.data" :key="campaign.uuid" class="flex flex-col">
                <img
                    v-if="campaign.coverImageUrl"
                    :src="campaign.coverImageUrl"
                    alt=""
                    loading="lazy"
                    class="aspect-video w-full object-cover"
                />
                <CardHeader class="gap-2">
                    <div class="flex items-start gap-3">
                        <Checkbox
                            v-if="canBulkDelete || canBulkRestore"
                            :model-value="selected.has(campaign.uuid)"
                            :aria-label="`Select ${campaign.topic}`"
                            class="mt-1 cursor-pointer"
                            @update:model-value="toggle(campaign.uuid, $event === true)"
                        />
                        <div class="flex min-w-0 flex-1 items-start justify-between gap-3">
                            <CardTitle as="h3" class="text-base leading-snug">
                                {{ campaign.topic }}
                            </CardTitle>
                            <div class="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                                <CampaignStatusTag :status="campaign.status" />
                                <Tag v-if="campaign.deletedAt !== null" variant="destructive">
                                    Suspended
                                </Tag>
                            </div>
                        </div>
                    </div>
                    <CardDescription class="line-clamp-2">
                        {{ campaign.headline ?? 'The script is still being prepared.' }}
                    </CardDescription>
                    <div
                        class="text-surface-500 dark:text-surface-300 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs"
                    >
                        <span>{{ campaign.creatorName ?? 'No author' }}</span>
                        <template v-if="campaign.createdAt">
                            <span aria-hidden="true">·</span>
                            <span>
                                {{
                                    formatDateTime(campaign.createdAt, 'en-US', {
                                        dateStyle: 'medium',
                                    })
                                }}
                            </span>
                        </template>
                        <template v-if="campaign.overallScoreAvg !== null">
                            <span aria-hidden="true">·</span>
                            <span>Score {{ campaign.overallScoreAvg }}</span>
                        </template>
                        <Tag v-if="campaign.qualityWarning" variant="warning">Quality flagged</Tag>
                    </div>
                </CardHeader>
                <CardContent class="mt-auto flex items-center justify-between gap-2 pt-0">
                    <div class="flex flex-wrap gap-1.5">
                        <Tag v-if="campaign.funnelStage" variant="outline">
                            {{ campaign.funnelStage }}
                        </Tag>
                        <Tag v-if="campaign.platform" variant="outline">{{
                            campaign.platform
                        }}</Tag>
                    </div>
                    <div class="flex items-center gap-1">
                        <Button as-child variant="outline" size="sm">
                            <Link :href="`/campaigns/${campaign.uuid}/studio`">
                                Open studio
                                <ArrowUpRight class="size-3.5" aria-hidden="true" />
                            </Link>
                        </Button>
                        <DataTableRowActions
                            :label="`Actions for ${campaign.topic}`"
                            :actions="actionsFor(campaign)"
                        />
                    </div>
                </CardContent>
            </Card>
        </div>

        <CampaignPager
            v-if="campaigns.last_page > 1"
            :current-page="campaigns.current_page"
            :last-page="campaigns.last_page"
            :total="campaigns.total"
            :previous-url="linkByLabel('previous')"
            :next-url="linkByLabel('next')"
        />
    </div>

    <CrudDialog
        :open="pendingDelete !== null"
        :title="`Suspend ${pendingDelete?.topic ?? 'campaign'}?`"
        description="The campaign is hidden from the default list and can be restored from the Suspended filter."
        confirm-label="Suspend campaign"
        confirm-variant="destructive"
        :loading="writing"
        :error="actionError"
        @update:open="(next) => !next && (pendingDelete = null)"
        @confirm="confirmDelete"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">
            The record and its generated media are kept; nothing is deleted from storage.
        </p>
    </CrudDialog>

    <CrudDialog
        :open="bulkAction !== null"
        :title="`${bulkAction === 'delete' ? 'Suspend' : 'Restore'} ${selected.size} campaigns?`"
        description="Only the selected campaigns are affected."
        :confirm-label="bulkAction === 'delete' ? 'Suspend selected' : 'Restore selected'"
        :confirm-variant="bulkAction === 'delete' ? 'destructive' : 'default'"
        :loading="writing"
        :error="actionError"
        @update:open="(next) => !next && (bulkAction = null)"
        @confirm="runBulk"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">
            {{
                bulkAction === 'delete'
                    ? 'Suspended campaigns disappear from the default list; their media is kept.'
                    : 'Restored campaigns return to the list in their previous lifecycle state.'
            }}
        </p>
    </CrudDialog>
</template>
