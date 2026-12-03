<script setup lang="ts">
/** One storyboard scene: preview, editable fields and its paid actions. */
import { computed, shallowRef } from 'vue';
import { router } from '@inertiajs/vue3';
import { ImageIcon, Mic, RefreshCw, Trash2, Video } from '@lucide/vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import NumberField from '@/Components/Forms/NumberField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/ui/card';
import { Tag, type TagVariant } from '@/Components/ui/tag';
import { useUnsavedChangesWarning, useZodForm } from '@/lib/forms';
import { writeFailureHandlers } from '@/lib/inertia-errors';
import { useDirtyReport } from '@/lib/dirty-report';
import { campaignSceneSchema } from '@/Modules/Campaigns/schemas/campaignScene';
import { derivedSceneStatus } from '@/Modules/Campaigns/sceneStatus';
import type { CampaignScene } from '@/Modules/Campaigns/types';
import { previewAspectClass } from './previewAspect';

const { campaignUuid, scene, aspectRatio, canEdit, canAssets, canVideo, clipEstimateLabel } =
    defineProps<{
        campaignUuid: string;
        scene: CampaignScene;
        /** Campaign canvas; the preview must never crop a 9:16 frame to 16:9. */
        aspectRatio: string;
        canEdit: boolean;
        canAssets: boolean;
        canVideo: boolean;
        /** This scene's share of the Gate 2 estimate, for the confirm dialog. */
        clipEstimateLabel: string;
    }>();

const emit = defineEmits<{ action: []; dirtyChange: [dirty: boolean] }>();

const aspectClass = computed(() => previewAspectClass(aspectRatio));
const sceneStatus = computed(() => derivedSceneStatus(scene));
const statusVariant = computed<TagVariant>(() => {
    const status = sceneStatus.value;

    if (status === 'failed') {
        return 'destructive';
    }

    if (['video_ready', 'assets_ready', 'image_ready', 'voiceover_ready'].includes(status)) {
        return 'success';
    }

    return status === 'video_generating' ? 'warning' : 'outline';
});

const { form, errors, submit, submitAttempts, touch, setField } = useZodForm({
    initial: {
        duration: scene.duration,
        voiceover: scene.voiceover,
        visual_description: scene.visualDescription,
        image_prompt: scene.imagePrompt,
        video_prompt: scene.videoPrompt,
        on_screen_text: scene.onScreenText ?? '',
        transition: scene.transition ?? 'cut',
    },
    schema: campaignSceneSchema,
});
useUnsavedChangesWarning(() => form.isDirty);
useDirtyReport(
    () => form.isDirty,
    (dirty) => emit('dirtyChange', dirty),
);

const PROMPTS = [
    { field: 'voiceover', label: 'Voiceover', rows: 3 },
    { field: 'visual_description', label: 'Visual description', rows: 2 },
    { field: 'image_prompt', label: 'Image prompt', rows: 2 },
    { field: 'video_prompt', label: 'Video prompt', rows: 2 },
] as const;

const pending = shallowRef<'image' | 'voiceover' | 'clip' | 'delete' | null>(null);
const failure = shallowRef<string | null>(null);
const confirmDelete = shallowRef(false);
const confirmClip = shallowRef(false);
const busy = computed(() => pending.value !== null);

const base = () => `/campaigns/${campaignUuid}/scenes/${scene.uuid}`;

const options = (action: NonNullable<typeof pending.value>, onSuccess?: () => void) => {
    pending.value = action;
    failure.value = null;

    return {
        preserveScroll: true,
        ...writeFailureHandlers((message) => {
            failure.value = message;
        }),
        onSuccess: () => {
            onSuccess?.();
            emit('action');
        },
        onFinish: () => {
            pending.value = null;
        },
    };
};

const save = (): void => {
    failure.value = null;
    submit(() =>
        form.patch(base(), {
            preserveScroll: true,
            onSuccess: () => {
                form.defaults();
                emit('action');
            },
            onError: (next: Record<string, string>) => {
                failure.value = next.status ?? next.approval ?? next.campaign ?? null;
            },
        }),
    );
};

const generate = (type: 'image' | 'voiceover', force: boolean): void => {
    router.post(`${base()}/${type}`, { force }, options(type));
};

const regenerateClip = (): void => {
    router.post(
        `${base()}/video/regenerate`,
        {},
        options('clip', () => {
            confirmClip.value = false;
        }),
    );
};

const deleteScene = (): void => {
    router.delete(
        base(),
        options('delete', () => {
            confirmDelete.value = false;
        }),
    );
};

const ask = (dialog: 'clip' | 'delete'): void => {
    failure.value = null;
    (dialog === 'clip' ? confirmClip : confirmDelete).value = true;
};

const assetButtons = computed(() => [
    {
        type: 'image' as const,
        exists: scene.image !== null,
        label: scene.image ? 'Regenerate image' : 'Generate image',
        icon: ImageIcon,
    },
    {
        type: 'voiceover' as const,
        exists: scene.voiceoverAsset !== null,
        label: scene.voiceoverAsset ? 'Regenerate voice' : 'Generate voice',
        icon: Mic,
    },
]);

const EMPTY_PREVIEW =
    'border-surface-300 text-surface-500 dark:border-surface-700 dark:text-surface-300 grid place-items-center rounded-lg border border-dashed text-xs';
</script>

<template>
    <Card>
        <CardHeader class="gap-3">
            <div class="flex flex-wrap items-start justify-between gap-2">
                <CardTitle as="h3" class="text-base">
                    Scene {{ scene.sceneNumber }}
                    <span class="text-surface-500 dark:text-surface-300 ml-2 text-xs font-normal">
                        {{ scene.startTime }}s–{{ scene.endTime }}s · {{ scene.duration }}s
                    </span>
                </CardTitle>
                <Tag :variant="statusVariant">{{ sceneStatus.replaceAll('_', ' ') }}</Tag>
            </div>
            <div class="grid grid-cols-2 gap-2">
                <img
                    v-if="scene.image"
                    :src="`/campaigns/${campaignUuid}/assets/${scene.image.uuid}`"
                    :alt="`Scene ${scene.sceneNumber} storyboard`"
                    loading="lazy"
                    class="w-full rounded-lg object-cover"
                    :class="aspectClass"
                />
                <div v-else :class="[aspectClass, EMPTY_PREVIEW]">No image yet</div>
                <video
                    v-if="scene.video"
                    :src="`/campaigns/${campaignUuid}/assets/${scene.video.uuid}`"
                    controls
                    preload="metadata"
                    :aria-label="`Scene ${scene.sceneNumber} generated clip`"
                    class="bg-surface-950 w-full rounded-lg object-cover"
                    :class="aspectClass"
                >
                    <track
                        kind="captions"
                        :src="`/campaigns/${campaignUuid}/captions?scene=${scene.uuid}`"
                        :label="`Scene ${scene.sceneNumber} captions`"
                        default
                    />
                </video>
                <div v-else :class="[aspectClass, EMPTY_PREVIEW]">No clip yet</div>
            </div>
        </CardHeader>
        <CardContent class="flex flex-col gap-3">
            <form class="flex flex-col gap-3" novalidate @submit.prevent="save">
                <FormErrorSummary :errors="errors" :submit-attempts="submitAttempts" />
                <NumberField
                    label="Duration (seconds)"
                    :name="`duration-${scene.uuid}`"
                    :min="1"
                    :max="30"
                    :step="1"
                    :disabled="!canEdit"
                    :model-value="form.duration"
                    :error="errors.duration"
                    @update:model-value="setField('duration', $event ?? 0)"
                    @blur="touch('duration')"
                />
                <TextareaField
                    v-for="prompt in PROMPTS"
                    :key="prompt.field"
                    :label="prompt.label"
                    :name="`${prompt.field}-${scene.uuid}`"
                    :rows="prompt.rows"
                    maxlength="2000"
                    :disabled="!canEdit"
                    :model-value="form[prompt.field]"
                    :error="errors[prompt.field]"
                    @update:model-value="setField(prompt.field, $event)"
                    @blur="touch(prompt.field)"
                />
                <div class="grid gap-3 sm:grid-cols-2">
                    <TextField
                        label="On-screen text"
                        :name="`on-screen-${scene.uuid}`"
                        maxlength="200"
                        :disabled="!canEdit"
                        :model-value="form.on_screen_text"
                        :error="errors.on_screen_text"
                        @update:model-value="setField('on_screen_text', $event)"
                        @blur="touch('on_screen_text')"
                    />
                    <TextField
                        label="Transition"
                        :name="`transition-${scene.uuid}`"
                        maxlength="50"
                        :disabled="!canEdit"
                        :model-value="form.transition"
                        :error="errors.transition"
                        @update:model-value="setField('transition', $event)"
                        @blur="touch('transition')"
                    />
                </div>
                <div v-if="canEdit" class="flex justify-end">
                    <Button type="submit" size="sm" :disabled="form.processing || busy">
                        Save scene
                    </Button>
                </div>
            </form>

            <p
                v-if="failure !== null"
                role="alert"
                class="text-aq-danger-strong text-sm font-medium"
            >
                {{ failure }}
            </p>

            <div
                class="border-surface-200 dark:border-surface-800 flex flex-wrap gap-2 border-t pt-3"
            >
                <template v-if="canAssets">
                    <Button
                        v-for="asset in assetButtons"
                        :key="asset.type"
                        variant="outline"
                        size="sm"
                        :disabled="busy"
                        :aria-busy="pending === asset.type || undefined"
                        @click="generate(asset.type, asset.exists)"
                    >
                        <RefreshCw
                            v-if="pending === asset.type || asset.exists"
                            class="size-3.5"
                            :class="
                                pending === asset.type && 'animate-spin motion-reduce:animate-none'
                            "
                            aria-hidden="true"
                        />
                        <component :is="asset.icon" v-else class="size-3.5" aria-hidden="true" />
                        {{ asset.label }}
                    </Button>
                </template>
                <Button
                    v-if="canVideo && scene.video"
                    variant="outline"
                    size="sm"
                    :disabled="busy"
                    @click="ask('clip')"
                >
                    <RefreshCw class="size-3.5" aria-hidden="true" />
                    Regenerate clip
                </Button>
                <Tag v-if="scene.video" variant="outline" class="self-center">
                    <Video class="mr-1 size-3.5" aria-hidden="true" />
                    Clip ready
                </Tag>
                <Button
                    v-if="canEdit"
                    variant="outline"
                    size="sm"
                    class="ml-auto"
                    :disabled="busy"
                    @click="ask('delete')"
                >
                    <Trash2 class="size-3.5" aria-hidden="true" />
                    Remove
                </Button>
            </div>
        </CardContent>

        <CrudDialog
            v-model:open="confirmClip"
            :title="`Regenerate scene ${scene.sceneNumber} clip?`"
            description="The current clip is deleted before the new one is requested. Kling bills a new generation."
            :confirm-label="`Regenerate clip — ${clipEstimateLabel}`"
            :loading="pending === 'clip'"
            :error="failure"
            @confirm="regenerateClip"
        >
            <p class="text-surface-600 dark:text-surface-300 text-sm">
                The estimate is this scene's share of the Gate 2 total. Provider billing is
                authoritative.
            </p>
        </CrudDialog>

        <CrudDialog
            v-model:open="confirmDelete"
            :title="`Remove scene ${scene.sceneNumber}?`"
            description="The scene and its generated assets will be removed. The campaign returns to script review."
            confirm-label="Remove scene"
            confirm-variant="destructive"
            :loading="pending === 'delete'"
            :error="failure"
            @confirm="deleteScene"
        >
            <p class="text-surface-600 dark:text-surface-300 text-sm">
                This cannot be undone. You will need to approve the storyboard again.
            </p>
        </CrudDialog>
    </Card>
</template>
