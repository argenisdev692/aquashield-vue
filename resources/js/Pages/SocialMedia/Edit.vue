<script setup lang="ts">
/** Review a package: edit the copy, schedule it, or publish after the gate. */
import { computed, shallowRef } from 'vue';
import { Head, Link, router } from '@inertiajs/vue3';
import { ArrowLeft, RotateCcw, Trash2 } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import DateTimeField from '@/Components/Forms/DateTimeField.vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import StickyFormBar from '@/Components/Forms/StickyFormBar.vue';
import TagsField from '@/Components/Forms/TagsField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import UnsavedChangesDialog from '@/Components/Forms/UnsavedChangesDialog.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { Tag } from '@/Components/ui/tag';
import { formatDateTime } from '@/lib/date';
import { useUnsavedChangesWarning, useZodForm } from '@/lib/forms';
import { writeFailureHandlers } from '@/lib/inertia-errors';
import { useNavigationGuard } from '@/lib/leave-guard';
import { useSocialMediaPlatformImage } from '@/Modules/SocialMedia/composables/useSocialMediaPlatformImage';
import {
    contentStatusOptions,
    editContentSchema,
    imageModeOptions,
    statusLabel,
    statusVariant,
    toDateTimeLocal,
    toUtcIso,
    type EditContentForm,
} from '@/Modules/SocialMedia/schemas/socialMedia';
import PlatformCopy from './components/PlatformCopy.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { content, canUpdate, canDelete, canRestore, canPublish } = defineProps<{
    content: Modules.SocialMedia.Application.DTOs.SocialMediaContentData;
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
    canPublish: boolean;
}>();

const editable = computed(() => content.status !== 'generating' && !content.is_suspended);
const scores = computed(() =>
    content.scores === null
        ? []
        : [
              { label: 'Human writing', score: content.scores.human_writing_index },
              { label: 'Virality', score: content.scores.virality_score },
              { label: 'Engagement', score: content.scores.engagement_score },
              { label: 'ROI', score: content.scores.roi_score },
              { label: 'Trend alignment', score: content.scores.trend_alignment },
          ],
);
const dated = computed(() => {
    if (content.published_at !== null) {
        return `Published ${formatDateTime(content.published_at)}`;
    }

    return content.scheduled_at !== null
        ? `Scheduled ${formatDateTime(content.scheduled_at)}`
        : `Created ${formatDateTime(content.created_at)}`;
});

const initial: EditContentForm = {
    headline: content.headline ?? '',
    body: content.body ?? '',
    call_to_action: content.call_to_action ?? '',
    hashtags: [...content.hashtags],
    status: content.status as EditContentForm['status'],
    scheduled_at: toDateTimeLocal(content.scheduled_at),
    platforms: content.platforms.map((platform) => ({
        platform: platform.platform,
        adapted_content: platform.adapted_content,
        hashtags: [...platform.hashtags],
        is_thread: platform.is_thread,
        thread_tweets: [...platform.thread_tweets],
        image_url: platform.image_url,
    })),
};

const { form, errors, fieldError, submit, submitAttempts, touch, setField } = useZodForm({
    initial,
    schema: editContentSchema,
});
const guard = useNavigationGuard(() => form.isDirty);
useUnsavedChangesWarning(() => form.isDirty);

const updatePlatform = (index: number, patch: Partial<EditContentForm['platforms'][number]>) => {
    setField(
        'platforms',
        form.platforms.map((platform, current) =>
            current === index ? { ...platform, ...patch } : platform,
        ),
    );
};

const save = (): void => {
    submit(() =>
        form
            .transform((data) => ({
                ...data,
                scheduled_at: data.status === 'scheduled' ? toUtcIso(data.scheduled_at) : null,
            }))
            .put(`/social-media/${content.uuid}`, { preserveScroll: true }),
    );
};

const discard = (): void => {
    form.reset();
    form.clearErrors();
};

const { render, isPending: isRendering, error: renderError } = useSocialMediaPlatformImage();
const imageMode = shallowRef<'full' | 'base'>('full');
const regenerated = shallowRef<Readonly<Record<string, string>>>({});
const renderingPlatform = shallowRef<string | null>(null);

const regenerate = async (platform: string): Promise<void> => {
    renderingPlatform.value = platform;

    try {
        const updated = await render({
            uuid: content.uuid,
            platform,
            imageMode: imageMode.value,
        });
        const url = updated.platforms.find((entry) => entry.platform === platform)?.image_url;

        if (url) {
            regenerated.value = { ...regenerated.value, [platform]: url };
        }
    } catch {
        // The composable's `error` is rendered above the platforms.
    } finally {
        renderingPlatform.value = null;
    }
};

type Action = 'publish' | 'delete' | 'restore';

const dialog = shallowRef<Action | null>(null);
const pending = shallowRef(false);
const dialogError = shallowRef<string | null>(null);

const open = (action: Action): void => {
    dialogError.value = null;
    dialog.value = action;
};

const confirm = (): void => {
    const action = dialog.value;

    if (action === null || pending.value) {
        return;
    }

    pending.value = true;
    dialogError.value = null;
    const options = {
        preserveScroll: true,
        ...writeFailureHandlers((message) => {
            dialogError.value = message;
        }),
        onSuccess: () => {
            dialog.value = null;

            if (action === 'publish') {
                form.status = 'published';
                form.defaults('status', 'published');
            }
        },
        onFinish: () => {
            pending.value = false;
        },
    };

    if (action === 'publish') {
        router.post(`/social-media/${content.uuid}/publish`, { confirm: true }, options);
    } else if (action === 'restore') {
        router.post(`/social-media/${content.uuid}/restore`, {}, options);
    } else {
        router.delete(`/social-media/${content.uuid}`, options);
    }
};

const COPY = {
    publish: {
        title: 'Publish this package?',
        description:
            'Publishing makes the package publicly visible. Confirm that the copy, artwork and CTA were reviewed.',
        confirm: 'Publish',
    },
    restore: {
        title: 'Restore this package?',
        description: 'The package returns to the active list with its previous status.',
        confirm: 'Restore',
    },
    delete: {
        title: 'Suspend this package?',
        description: 'The package is soft-deleted and removed from the public feed.',
        confirm: 'Suspend',
    },
} as const;

const imageModes = imageModeOptions.filter((option) => option.value !== 'none');

const MUTED = 'text-surface-500 dark:text-surface-400 text-xs';
const ALERT =
    'border-aq-danger/40 bg-aq-danger/5 text-aq-danger-strong rounded-lg border px-3 py-2 text-sm';
</script>

<template>
    <Head title="Review social media content" />
    <PageHeader
        title="Review social media content"
        subtitle="Edit the master copy, schedule it, or publish after the quality gate."
    >
        <template #actions>
            <Button as-child variant="outline" size="header">
                <Link href="/social-media">
                    <ArrowLeft class="size-4" aria-hidden="true" />
                    Back to list
                </Link>
            </Button>
        </template>
    </PageHeader>

    <div class="mt-6 flex flex-col gap-4">
        <Card>
            <img
                v-if="content.cover_image_url !== null"
                :src="content.cover_image_url"
                :alt="`Cover artwork for ${content.topic}`"
                :title="content.cover_image_prompt ?? undefined"
                loading="lazy"
                decoding="async"
                class="aspect-video w-full object-cover"
            />
            <CardHeader class="gap-2">
                <div class="flex flex-wrap items-center gap-2">
                    <Tag
                        :variant="
                            content.is_suspended ? 'destructive' : statusVariant(content.status)
                        "
                    >
                        {{ content.is_suspended ? 'Suspended' : statusLabel(content.status) }}
                    </Tag>
                    <Tag v-if="content.all_scores_pass" variant="success">Scores passed</Tag>
                    <span :class="MUTED">
                        {{ content.provider }} · {{ content.language }} ·
                        {{ content.funnel_stage.toUpperCase() }}
                    </span>
                    <span v-if="content.overall_score_avg !== null" :class="MUTED">
                        Score {{ content.overall_score_avg }}/100
                    </span>
                </div>
                <CardTitle class="text-lg">
                    {{ content.topic }}
                </CardTitle>
                <CardDescription>
                    {{ dated }}
                    <span v-if="content.cover_image_url !== null" class="mt-1 block text-xs">
                        Cover artwork is generated with the package; per-platform graphics can be
                        regenerated individually.
                    </span>
                </CardDescription>
            </CardHeader>
            <CardContent v-if="scores.length > 0">
                <div class="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
                    <div
                        v-for="entry in scores"
                        :key="entry.label"
                        class="border-aq-content-line bg-surface-50 dark:bg-surface-900 rounded-lg border p-2.5"
                    >
                        <div class="flex items-center justify-between gap-2">
                            <span
                                class="text-surface-700 dark:text-surface-200 text-xs font-medium"
                            >
                                {{ entry.label }}
                            </span>
                            <Tag :variant="entry.score.passes ? 'success' : 'warning'">
                                {{ entry.score.value }}/{{ entry.score.threshold }}
                            </Tag>
                        </div>
                        <p class="mt-1 line-clamp-2" :class="MUTED">
                            {{ entry.score.explanation }}
                        </p>
                    </div>
                </div>
            </CardContent>
            <CardContent v-if="content.quality_warning_message !== null">
                <p
                    class="border-aq-warning/40 bg-aq-warning/5 text-aq-warning-strong rounded-lg border px-3 py-2 text-sm"
                >
                    {{ content.quality_warning_message }}
                </p>
            </CardContent>
        </Card>

        <Card v-if="content.is_suspended">
            <CardHeader>
                <CardTitle>This package is suspended</CardTitle>
                <CardDescription>
                    It is hidden from the public feed and the active list. Restore it to continue
                    editing or publishing.
                </CardDescription>
            </CardHeader>
            <CardContent v-if="canRestore">
                <Button @click="open('restore')">
                    <RotateCcw class="size-4" aria-hidden="true" />
                    Restore package
                </Button>
            </CardContent>
        </Card>
        <Card v-else-if="!editable">
            <CardHeader>
                <CardTitle>This package is generating</CardTitle>
                <CardDescription>
                    Wait for the quality loop to finish before editing. The list view still supports
                    suspend.
                </CardDescription>
            </CardHeader>
        </Card>
        <Card v-else>
            <CardHeader>
                <CardTitle>Copy and lifecycle</CardTitle>
                <CardDescription>
                    Per-platform copy is generated; this form edits the master package shown on the
                    list and in the public feed.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <form class="flex flex-col gap-4" novalidate @submit.prevent="save">
                    <FormErrorSummary :errors="errors" :submit-attempts="submitAttempts" />
                    <TextField
                        label="Headline"
                        name="headline"
                        required
                        maxlength="255"
                        :disabled="!canUpdate"
                        :model-value="form.headline"
                        :error="errors.headline"
                        @update:model-value="setField('headline', $event)"
                        @blur="touch('headline')"
                    />
                    <TextareaField
                        label="Body"
                        name="body"
                        :rows="8"
                        required
                        :disabled="!canUpdate"
                        :model-value="form.body"
                        :error="errors.body"
                        @update:model-value="setField('body', $event)"
                        @blur="touch('body')"
                    />
                    <TextField
                        label="Call to action"
                        name="call_to_action"
                        required
                        maxlength="500"
                        :disabled="!canUpdate"
                        :model-value="form.call_to_action"
                        :error="errors.call_to_action"
                        @update:model-value="setField('call_to_action', $event)"
                        @blur="touch('call_to_action')"
                    />
                    <TagsField
                        label="Hashtags"
                        name="hashtags"
                        :max-tags="20"
                        hint="Up to 20; each tag is capped at 50 characters."
                        :disabled="!canUpdate"
                        :model-value="form.hashtags"
                        :error="fieldError('hashtags')"
                        @update:model-value="setField('hashtags', $event)"
                    />

                    <div v-if="form.platforms.length > 0" class="flex flex-col gap-3">
                        <div>
                            <h3 class="text-surface-900 dark:text-surface-0 text-sm font-semibold">
                                Per-platform copy
                            </h3>
                            <p :class="MUTED">
                                Edit the adapted copy for each network. Images and image prompts are
                                preserved unless you regenerate one.
                            </p>
                        </div>
                        <p v-if="errors.platforms" role="alert" :class="ALERT">
                            {{ errors.platforms }}
                        </p>
                        <template v-if="canUpdate">
                            <SelectField
                                label="Image regeneration mode"
                                name="image_regeneration_mode"
                                hint="Full renders one new image; base renders a palette plate."
                                :options="imageModes"
                                :model-value="imageMode"
                                @update:model-value="
                                    imageMode = $event === 'base' ? 'base' : 'full'
                                "
                            />
                            <p v-if="renderError" role="alert" :class="ALERT">
                                {{ renderError.message }}
                            </p>
                        </template>
                        <PlatformCopy
                            v-for="(platform, index) in form.platforms"
                            :key="platform.platform"
                            :platform="platform"
                            :index="index"
                            :image-url="regenerated[platform.platform] ?? platform.image_url"
                            :can-update="canUpdate"
                            :rendering="renderingPlatform === platform.platform"
                            :busy="isRendering"
                            :field-error="fieldError"
                            @change="updatePlatform(index, $event)"
                            @regenerate="regenerate(platform.platform)"
                        />
                    </div>

                    <div
                        v-if="content.status === 'published'"
                        class="border-aq-content-line bg-surface-50 dark:bg-surface-900 rounded-lg border p-3"
                    >
                        <Tag variant="success">Published</Tag>
                        <p class="text-surface-600 dark:text-surface-300 mt-2 text-sm">
                            Editing copy keeps this package live. Use the list view to suspend it.
                        </p>
                    </div>
                    <div v-else class="grid gap-3 sm:grid-cols-2">
                        <SelectField
                            label="Status"
                            name="status"
                            required
                            :options="contentStatusOptions"
                            :disabled="!canUpdate"
                            :model-value="form.status"
                            :error="errors.status"
                            @update:model-value="
                                setField('status', ($event ?? 'ready') as EditContentForm['status'])
                            "
                        />
                        <DateTimeField
                            label="Scheduled at"
                            name="scheduled_at"
                            hint="Local time. Converted to UTC when saved."
                            :required="form.status === 'scheduled'"
                            :disabled="!canUpdate"
                            :model-value="form.scheduled_at"
                            :error="errors.scheduled_at"
                            @update:model-value="setField('scheduled_at', $event)"
                            @blur="touch('scheduled_at')"
                        />
                    </div>

                    <div class="flex flex-wrap gap-2">
                        <Button
                            v-if="
                                canPublish &&
                                (content.status === 'ready' || content.status === 'needs_review')
                            "
                            variant="outline"
                            :disabled="form.isDirty"
                            :title="form.isDirty ? 'Save changes before publishing.' : undefined"
                            @click="open('publish')"
                        >
                            Publish
                        </Button>
                        <Button v-if="canDelete" variant="destructive" @click="open('delete')">
                            <Trash2 class="size-4" aria-hidden="true" />
                            Suspend
                        </Button>
                    </div>

                    <StickyFormBar
                        :summary="content.topic"
                        :is-dirty="form.isDirty"
                        :processing="form.processing"
                        submit-label="Save changes"
                        :disabled="!canUpdate"
                        discardable
                        discard-label="Discard changes"
                        @discard="discard"
                    />
                </form>
            </CardContent>
        </Card>
    </div>

    <CrudDialog
        :open="dialog !== null"
        :title="dialog ? COPY[dialog].title : ''"
        :description="dialog ? COPY[dialog].description : undefined"
        :confirm-label="dialog ? COPY[dialog].confirm : 'Confirm'"
        :confirm-variant="dialog === 'delete' ? 'destructive' : 'default'"
        :loading="pending"
        :error="dialogError"
        @update:open="(next) => !next && (dialog = null)"
        @confirm="confirm"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">
            The action is recorded in the social media audit log.
        </p>
    </CrudDialog>

    <UnsavedChangesDialog :guard="guard" />
</template>
