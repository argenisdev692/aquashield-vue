<script setup lang="ts">
/**
 * Script review → Gate 1 → assets → Gate 2 → assembly. The server owns the
 * state machine and re-checks every action; the status sets here only keep a
 * control off screen for a transition it would reject.
 */
import { computed, shallowRef, watch } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import {
    ArrowLeft,
    CircleCheck,
    Clapperboard,
    Download,
    Film,
    ShieldCheck,
    Sparkles,
} from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import UnsavedChangesDialog from '@/Components/Forms/UnsavedChangesDialog.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { Tag } from '@/Components/ui/tag';
import { formatDateTime } from '@/lib/date';
import { writeFailureHandlers } from '@/lib/inertia-errors';
import { useNavigationGuard } from '@/lib/leave-guard';
import CampaignStatusTag from '@/Modules/Campaigns/components/CampaignStatusTag.vue';
import { useCampaignStatus } from '@/Modules/Campaigns/composables/useCampaignStatus';
import { campaignRetryTarget } from '@/Modules/Campaigns/recovery';
import type { CampaignScene, CampaignStatus, CampaignStudioProps } from '@/Modules/Campaigns/types';
import CampaignCopyCard from './components/CampaignCopyCard.vue';
import CampaignGenerationPanel from './components/CampaignGenerationPanel.vue';
import CampaignScheduleCard from './components/CampaignScheduleCard.vue';
import NewSceneForm from './components/NewSceneForm.vue';
import { previewAspectClass } from './components/previewAspect';
import SceneCard from './components/SceneCard.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const {
    campaign,
    scenes,
    assets,
    tasks,
    estimate,
    can,
    errors = undefined,
} = defineProps<{
    campaign: CampaignStudioProps['campaign'];
    scenes: CampaignStudioProps['scenes'];
    assets: CampaignStudioProps['assets'];
    tasks: CampaignStudioProps['tasks'];
    estimate: CampaignStudioProps['estimate'];
    can: CampaignStudioProps['can'];
    errors?: Record<string, string>;
}>();

const statuses = (...values: CampaignStatus[]): ReadonlySet<CampaignStatus> => new Set(values);

const BUSY = statuses('script_generating', 'assets_generating', 'video_generating', 'assembling');
const EDITABLE = statuses('draft', 'script_review', 'script_approved');
const ASSETS = statuses(
    'script_approved',
    'assets_generating',
    'assets_review',
    'completed',
    'failed',
);
const VIDEO = statuses('assets_review', 'completed');
const ASSEMBLY = statuses('completed', 'video_generation_pending', 'assembly_pending', 'failed');
const REGENERABLE = statuses(
    'draft',
    'script_review',
    'script_approved',
    'assets_review',
    'completed',
    'failed',
);
const COPY_EDITABLE = statuses(
    'draft',
    'script_review',
    'script_approved',
    'assets_review',
    'completed',
    'published',
    'scheduled',
    'failed',
);

const money = (minor: number): string =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(minor / 100);

const {
    status: liveStatus,
    failed: statusFailed,
    refresh: refreshStatus,
} = useCampaignStatus(
    () => campaign.uuid,
    () => campaign.status,
);

const pending = shallowRef<string | null>(null);

watch([liveStatus, () => campaign.status, pending], () => {
    if (pending.value === null && liveStatus.value !== campaign.status) {
        router.reload({ only: ['campaign', 'scenes', 'assets', 'tasks', 'estimate'] });
    }
});

const approved = computed(() => campaign.approvedScriptVersion === campaign.scriptVersion);
const allAssetsReady = computed(
    () =>
        scenes.length > 0 &&
        scenes.every((scene) => scene.image !== null && scene.voiceoverAsset !== null),
);
const allVideosReady = computed(
    () => scenes.length > 0 && scenes.every((scene) => scene.video !== null),
);
const finalVideo = computed(() => assets.find((asset) => asset.type === 'final_video') ?? null);
const thumbnail = computed(() => assets.find((asset) => asset.type === 'thumbnail') ?? null);

const editable = computed(() => can.edit && EDITABLE.has(campaign.status));
const canGenerateAssets = computed(
    () => can.assets && approved.value && ASSETS.has(campaign.status),
);
const canRegenerateScript = computed(
    () =>
        can.assets &&
        !BUSY.has(campaign.status) &&
        !BUSY.has(liveStatus.value) &&
        REGENERABLE.has(campaign.status),
);
const canRegenerateClip = computed(() => can.video && approved.value && VIDEO.has(campaign.status));
const canAssemble = computed(
    () => can.assemble && allVideosReady.value && ASSEMBLY.has(campaign.status),
);
const canConfirmVideo = computed(
    () =>
        can.video &&
        approved.value &&
        allAssetsReady.value &&
        (campaign.status === 'assets_review' ||
            (campaign.status === 'failed' && !allVideosReady.value)),
);
const canSchedule = computed(
    () => can.publish && ['scheduled', 'script_approved', 'completed'].includes(campaign.status),
);
const canCancelSchedule = computed(() => campaign.status === 'scheduled' && can.edit);
const retryTarget = computed(() => campaignRetryTarget(campaign, scenes));

const assemblyLabel = computed(() => {
    if (campaign.status === 'completed') {
        return 'Rebuild video';
    }

    return campaign.status === 'failed' ? 'Retry assembly' : 'Assemble final video';
});

const clipEstimate = (scene: CampaignScene): string =>
    money(
        estimate.total_seconds > 0
            ? Math.round((estimate.estimated_cost_minor * scene.duration) / estimate.total_seconds)
            : 0,
    );

const failure = shallowRef<string | null>(null);
const dialogError = shallowRef<string | null>(null);
const dialog = shallowRef<'script' | 'video' | 'publish' | null>(null);

const actionError = computed(
    () =>
        failure.value ??
        errors?.status ??
        errors?.approval ??
        errors?.quota ??
        errors?.campaign ??
        errors?.error,
);

/* One write at a time. A dialog write also shows its failure inside the dialog. */
const post = (
    action: string,
    path: string,
    data: Record<string, string[] | number | boolean | string> = {},
) => {
    if (pending.value !== null) {
        return;
    }

    const inDialog = dialog.value !== null;
    pending.value = action;
    failure.value = null;
    dialogError.value = null;

    router.post(`/campaigns/${campaign.uuid}/${path}`, data, {
        preserveScroll: true,
        ...writeFailureHandlers((message) => {
            failure.value = message;

            if (inDialog) {
                dialogError.value = message;
            }
        }),
        onSuccess: () => {
            dialog.value = null;
        },
        onFinish: () => {
            pending.value = null;
            refreshStatus();
        },
    });
};

const openDialog = (name: 'script' | 'video' | 'publish'): void => {
    failure.value = null;
    dialogError.value = null;
    dialog.value = name;
};

const closeDialog = (open: boolean): void => {
    if (!open) {
        dialog.value = null;
    }
};

const move = (index: number, step: -1 | 1): void => {
    const order = scenes.map((scene) => scene.uuid);
    const target = index + step;
    const [moved, other] = [order[index], order[target]];

    if (moved !== undefined && other !== undefined) {
        order[index] = other;
        order[target] = moved;
        post('reorder', 'scenes/reorder', { uuids: order });
    }
};

const retry = (): void => {
    const target = retryTarget.value;

    switch (target?.kind) {
        case 'asset':
            post('asset', `scenes/${target.sceneUuid}/${target.type}`, { force: false });
            break;
        case 'video':
            openDialog('video');
            break;
        case 'assembly':
            post('assemble', 'assemble');
            break;
        case 'script':
            openDialog('script');
            break;
    }
};

const dirtyKeys = shallowRef<ReadonlySet<string>>(new Set());
const guard = useNavigationGuard(() => dirtyKeys.value.size > 0);

const reportDirty = (key: string, dirty: boolean): void => {
    if (dirtyKeys.value.has(key) === dirty) {
        return;
    }

    const next = new Set(dirtyKeys.value);

    if (dirty) {
        next.add(key);
    } else {
        next.delete(key);
    }

    dirtyKeys.value = next;
};

const HEADING = 'text-surface-900 dark:text-surface-0 text-lg font-semibold';
const MUTED = 'text-surface-500 dark:text-surface-300';
</script>

<template>
    <Head :title="`${campaign.topic} · Campaign`" />
    <PageHeader
        :title="campaign.topic"
        subtitle="Script review → Gate 1 → assets → Gate 2 → video assembly."
    >
        <template #actions>
            <Button as-child variant="outline" size="header">
                <Link href="/campaigns">
                    <ArrowLeft class="size-4" aria-hidden="true" />
                    Campaigns
                </Link>
            </Button>
            <!-- A file download, so a plain anchor and not an Inertia visit. -->
            <Button v-if="finalVideo" as-child size="header">
                <a :href="`/campaigns/${campaign.uuid}/download`">
                    <Download class="size-4" aria-hidden="true" />
                    Download final video
                </a>
            </Button>
        </template>
    </PageHeader>

    <div class="mt-4 flex flex-col gap-6">
        <p
            v-if="actionError"
            role="alert"
            class="border-aq-danger/40 bg-aq-danger/5 text-aq-danger-strong rounded-lg border px-3 py-2 text-sm"
        >
            {{ actionError }}
        </p>

        <div
            v-if="statusFailed"
            role="alert"
            class="border-aq-warning/40 bg-aq-warning/5 text-aq-warning-strong flex flex-wrap items-center justify-between gap-3 rounded-lg border px-3 py-2 text-sm"
        >
            <span>The live status could not be checked. This screen may be out of date.</span>
            <Button variant="outline" size="sm" @click="refreshStatus">Check again</Button>
        </div>

        <Card>
            <CardHeader class="gap-3">
                <div class="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <CardTitle class="flex flex-wrap items-center gap-2">
                            {{ campaign.topic }}
                            <span role="status" aria-live="polite">
                                <CampaignStatusTag :status="campaign.status" />
                            </span>
                        </CardTitle>
                        <CardDescription class="mt-1">
                            {{ campaign.brief ?? 'No brief recorded.' }}
                        </CardDescription>
                    </div>
                    <div class="flex flex-wrap gap-2">
                        <Tag variant="outline">v{{ campaign.scriptVersion }}</Tag>
                        <Tag v-if="campaign.funnelStage" variant="outline">
                            {{ campaign.funnelStage }}
                        </Tag>
                        <Tag v-if="campaign.platform" variant="outline">{{
                            campaign.platform
                        }}</Tag>
                        <Tag v-if="campaign.aspectRatio" variant="outline">
                            {{ campaign.aspectRatio }}
                        </Tag>
                    </div>
                </div>

                <p
                    v-if="campaign.qualityWarning"
                    role="alert"
                    class="border-aq-warning/40 bg-aq-warning/10 text-aq-warning-strong rounded-lg border px-3 py-2 text-sm"
                >
                    {{
                        campaign.qualityWarningMessage ??
                        'The quality loop flagged this draft for review.'
                    }}
                </p>

                <div class="flex flex-wrap items-center gap-2">
                    <Button
                        v-if="can.approve && campaign.status === 'script_review'"
                        :disabled="pending !== null"
                        @click="post('approve', 'approve', { confirm: 1 })"
                    >
                        <ShieldCheck class="size-4" aria-hidden="true" />
                        Approve script & storyboard
                    </Button>
                    <Tag v-if="approved" variant="success" class="self-center">
                        <CircleCheck class="mr-1 size-3.5" aria-hidden="true" />
                        Script approved for v{{ campaign.approvedScriptVersion }}
                    </Tag>
                    <Tag v-else variant="warning" class="self-center">
                        Approval required before any paid asset
                    </Tag>
                    <Button
                        v-if="canGenerateAssets && scenes.length > 0"
                        variant="outline"
                        :disabled="pending !== null"
                        @click="post('assets', 'assets/generate', { force: false })"
                    >
                        <Sparkles class="size-4" aria-hidden="true" />
                        Generate all scene images & voiceovers
                    </Button>
                    <Button
                        v-if="canRegenerateScript"
                        variant="outline"
                        :disabled="pending !== null"
                        @click="openDialog('script')"
                    >
                        Regenerate script
                    </Button>
                </div>
            </CardHeader>
        </Card>

        <CampaignCopyCard
            v-if="can.edit && COPY_EDITABLE.has(campaign.status)"
            :key="`copy-${campaign.uuid}`"
            :campaign="campaign"
            @dirty-change="reportDirty('copy', $event)"
        />
        <CampaignScheduleCard
            v-if="canSchedule || canCancelSchedule"
            :key="`schedule-${campaign.uuid}`"
            :campaign="campaign"
            :can-schedule="canSchedule"
            :can-cancel="canCancelSchedule"
            @dirty-change="reportDirty('schedule', $event)"
        />
        <CampaignGenerationPanel
            :status="campaign.status"
            :scenes="scenes"
            :tasks="tasks"
            :retry-target="retryTarget"
            :pending="pending !== null"
            @retry="retry"
        />

        <section class="flex flex-col gap-3">
            <div class="flex flex-wrap items-end justify-between gap-2">
                <div>
                    <h2 :class="HEADING">1. Script & storyboard</h2>
                    <p class="text-sm" :class="MUTED">
                        One contiguous timeline. Editing any row bumps the script version and closes
                        Gate 1.
                    </p>
                </div>
                <p v-if="campaign.approvedAt" class="text-xs" :class="MUTED">
                    Approved {{ formatDateTime(campaign.approvedAt) }}
                </p>
            </div>

            <Card v-if="scenes.length === 0">
                <CardContent class="py-8 text-sm" :class="MUTED">
                    No storyboard yet. Choose a reel/story format and run the script generation, or
                    add the first scene below.
                </CardContent>
            </Card>
            <div v-else class="grid gap-4 xl:grid-cols-2">
                <div v-for="(scene, index) in scenes" :key="scene.uuid" class="flex flex-col gap-2">
                    <div class="flex items-center justify-between gap-2">
                        <span class="text-xs font-medium tracking-wide uppercase" :class="MUTED">
                            Scene {{ index + 1 }} of {{ scenes.length }}
                        </span>
                        <div v-if="editable" class="flex gap-1">
                            <Button
                                variant="outline"
                                size="sm"
                                :aria-label="`Move scene ${index + 1} up`"
                                :disabled="index === 0 || pending !== null"
                                @click="move(index, -1)"
                            >
                                Up
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                :aria-label="`Move scene ${index + 1} down`"
                                :disabled="index === scenes.length - 1 || pending !== null"
                                @click="move(index, 1)"
                            >
                                Down
                            </Button>
                        </div>
                    </div>
                    <SceneCard
                        :campaign-uuid="campaign.uuid"
                        :scene="scene"
                        :aspect-ratio="campaign.aspectRatio"
                        :can-edit="editable"
                        :can-assets="canGenerateAssets"
                        :can-video="canRegenerateClip"
                        :clip-estimate-label="clipEstimate(scene)"
                        @action="refreshStatus"
                        @dirty-change="reportDirty(`scene-${scene.uuid}`, $event)"
                    />
                </div>
            </div>

            <NewSceneForm
                v-if="editable"
                :key="campaign.uuid"
                :campaign-uuid="campaign.uuid"
                @dirty-change="reportDirty('new-scene', $event)"
            />
        </section>

        <section class="flex flex-col gap-3">
            <div>
                <h2 :class="HEADING">2. Gate 2 — video generation</h2>
                <p class="text-sm" :class="MUTED">
                    Kling is only called after this confirmation. The hash binds the approval to
                    this exact scene set.
                </p>
            </div>
            <Card>
                <CardHeader>
                    <CardTitle as="h3" class="text-base">Estimated video generation</CardTitle>
                    <CardDescription>
                        {{ estimate.scene_count }} scenes · {{ estimate.total_seconds }}s total ·
                        {{ estimate.model }} · {{ estimate.resolution }}
                    </CardDescription>
                </CardHeader>
                <CardContent class="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <p
                            class="text-surface-900 dark:text-surface-0 text-2xl font-semibold tabular-nums"
                        >
                            {{ money(estimate.estimated_cost_minor) }}
                        </p>
                        <p class="text-xs" :class="MUTED">
                            Estimate from the configured per-second rate. Provider billing is
                            authoritative.
                        </p>
                    </div>
                    <Button
                        v-if="canConfirmVideo"
                        :disabled="pending !== null"
                        @click="openDialog('video')"
                    >
                        <Clapperboard class="size-4" aria-hidden="true" />
                        {{
                            campaign.status === 'failed'
                                ? 'Retry missing clips'
                                : 'Generate Video Clips'
                        }}
                    </Button>
                    <Tag v-if="allVideosReady" variant="success">
                        <Film class="mr-1 size-3.5" aria-hidden="true" />
                        All scene clips ready
                    </Tag>
                </CardContent>
            </Card>
        </section>

        <section class="flex flex-col gap-3">
            <div>
                <h2 :class="HEADING">3. Assembly & final preview</h2>
                <p class="text-sm" :class="MUTED">
                    FFmpeg normalises every clip, syncs the voiceover, burns the SRT and exports the
                    final MP4 plus a thumbnail.
                </p>
            </div>
            <Card>
                <CardContent class="flex flex-wrap items-center justify-between gap-3 py-5">
                    <div class="text-surface-600 dark:text-surface-300 text-sm">
                        <p>
                            Status: <strong>{{ campaign.status.replaceAll('_', ' ') }}</strong>
                        </p>
                        <p v-if="finalVideo" class="mt-1 text-xs">
                            Final MP4 stored {{ Math.round(finalVideo.bytes / 1024 / 1024) }} MB.
                            <template v-if="thumbnail">Thumbnail generated.</template>
                        </p>
                        <p v-else class="mt-1 text-xs">
                            The final video appears here after every scene has a clip and assembly
                            finishes.
                        </p>
                    </div>
                    <div class="flex flex-wrap gap-2">
                        <Button
                            v-if="canAssemble"
                            variant="outline"
                            :disabled="pending !== null"
                            @click="post('assemble', 'assemble')"
                        >
                            {{ assemblyLabel }}
                        </Button>
                        <Button
                            v-if="can.publish && approved && campaign.status === 'completed'"
                            :disabled="pending !== null"
                            @click="openDialog('publish')"
                        >
                            Publish campaign
                        </Button>
                    </div>
                </CardContent>
                <CardContent v-if="finalVideo" class="pt-0">
                    <video
                        :src="`/campaigns/${campaign.uuid}/download`"
                        controls
                        preload="metadata"
                        aria-label="Final campaign video"
                        :poster="
                            thumbnail
                                ? `/campaigns/${campaign.uuid}/assets/${thumbnail.uuid}`
                                : undefined
                        "
                        class="bg-surface-950 w-full rounded-xl"
                        :class="[
                            previewAspectClass(campaign.aspectRatio),
                            campaign.aspectRatio !== '16:9' && 'mx-auto max-w-md',
                        ]"
                    >
                        <track
                            kind="captions"
                            :src="`/campaigns/${campaign.uuid}/captions`"
                            label="Campaign captions"
                            default
                        />
                    </video>
                    <p class="mt-2 text-xs" :class="MUTED">
                        Captions are burned into the exported video and available as a track here.
                    </p>
                </CardContent>
            </Card>
        </section>
    </div>

    <CrudDialog
        :open="dialog === 'script'"
        title="Regenerate the script?"
        description="The current storyboard is replaced and every scene image, voiceover and clip is deleted. Both approvals are revoked."
        confirm-label="Regenerate script"
        confirm-variant="destructive"
        :loading="pending === 'script'"
        :error="dialogError"
        @update:open="closeDialog"
        @confirm="post('script', 'script/regenerate')"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">
            The AI writes a new script and storyboard from the same brief. This cannot be undone,
            and the generated media is billed again.
        </p>
    </CrudDialog>

    <CrudDialog
        :open="dialog === 'video'"
        title="Generate video clips?"
        description="This is the expensive step. Kling will be called once per scene."
        :confirm-label="
            campaign.status === 'failed'
                ? `Retry missing clips — up to ${money(estimate.estimated_cost_minor)}`
                : `Generate ${estimate.scene_count} clips — ${money(estimate.estimated_cost_minor)}`
        "
        :confirm-disabled="!allAssetsReady"
        :loading="pending === 'video'"
        :error="dialogError"
        @update:open="closeDialog"
        @confirm="post('video', 'video/generate', { confirm: 1, expected_hash: estimate.hash })"
    >
        <div class="text-surface-600 dark:text-surface-300 flex flex-col gap-2 text-sm">
            <p>
                Model <strong>{{ estimate.model }}</strong
                >, resolution <strong>{{ estimate.resolution }}</strong
                >, total <strong>{{ estimate.total_seconds }}s</strong>.
            </p>
            <p>
                Every scene must already have an approved image and voiceover. Existing clips are
                never re-billed automatically.
            </p>
            <p v-if="campaign.status === 'failed'">
                Only scenes without a clip are submitted. The estimate covers the full scene set, so
                the final charge is lower.
            </p>
            <p v-if="!allAssetsReady" role="alert" class="text-aq-danger-strong">
                Some scenes are missing an image or voiceover. Generate those assets first.
            </p>
        </div>
    </CrudDialog>

    <CrudDialog
        :open="dialog === 'publish'"
        title="Publish campaign?"
        description="This records the campaign as published. Launching the ad in Meta Ads Manager is still a manual step."
        confirm-label="Publish campaign"
        :loading="pending === 'publish'"
        :error="dialogError"
        @update:open="closeDialog"
        @confirm="post('publish', 'publish', { confirm: 1 })"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">
            The approved script is v{{ campaign.approvedScriptVersion }}. Publishing does not
            invalidate the approval.
        </p>
    </CrudDialog>

    <UnsavedChangesDialog :guard="guard" />
</template>
