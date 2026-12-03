<script setup lang="ts">
/** Queue progress and the one recovery action worth offering. */
import { computed } from 'vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { Tag, type TagVariant } from '@/Components/ui/tag';
import { humanize } from '@/lib/utils';
import type { CampaignRetry } from '@/Modules/Campaigns/recovery';
import type { CampaignScene, CampaignStatus, CampaignTask } from '@/Modules/Campaigns/types';

const { status, scenes, tasks, retryTarget, pending } = defineProps<{
    status: CampaignStatus;
    scenes: CampaignScene[];
    tasks: CampaignTask[];
    retryTarget: CampaignRetry;
    pending: boolean;
}>();

const emit = defineEmits<{ retry: [] }>();

const IN_FLIGHT: ReadonlySet<CampaignStatus> = new Set([
    'script_generating',
    'assets_generating',
    'video_generation_pending',
    'video_generating',
    'assembly_pending',
    'assembling',
]);

const taskVariant = (state: string): TagVariant => {
    if (state === 'failed') {
        return 'destructive';
    }

    return state === 'succeeded' ? 'success' : 'warning';
};

const activeTasks = computed(() =>
    tasks
        .filter((task) => task.status !== 'succeeded')
        .map((task) => {
            const scene = scenes.find((candidate) => candidate.uuid === task.sceneUuid);
            const owner = scene === undefined ? 'Campaign' : `Scene ${scene.sceneNumber}`;

            return {
                ...task,
                label: `${owner} · ${humanize(task.type)}`,
                percent: Math.min(100, Math.max(0, task.progress)),
            };
        }),
);

const failedScenes = computed(() => scenes.filter((scene) => scene.status === 'failed'));
const failedWithoutTask = computed(() => {
    const withTask = new Set(tasks.map((task) => task.sceneUuid));

    return failedScenes.value.filter((scene) => !withTask.has(scene.uuid));
});

const inFlight = computed(() => IN_FLIGHT.has(status));
const visible = computed(
    () =>
        inFlight.value ||
        activeTasks.value.length > 0 ||
        failedScenes.value.length > 0 ||
        retryTarget !== null,
);

const retryLabel = computed(() => {
    switch (retryTarget?.kind) {
        case 'asset':
            return `Retry ${retryTarget.type}`;
        case 'video':
            return 'Retry missing clips';
        case 'assembly':
            return 'Retry assembly';
        default:
            return 'Review script regeneration';
    }
});

const missingAsset = (scene: CampaignScene): string => {
    if (scene.image === null) {
        return 'image';
    }

    if (scene.voiceoverAsset === null) {
        return 'voiceover';
    }

    return scene.video === null ? 'clip' : 'generation';
};
</script>

<template>
    <Card v-if="visible">
        <CardHeader class="gap-1">
            <CardTitle class="text-base">Generation</CardTitle>
            <CardDescription>
                Live progress from the queue. Provider error text stays in the server log.
            </CardDescription>
        </CardHeader>
        <CardContent class="flex flex-col gap-3">
            <div role="status" aria-live="polite" class="flex flex-col gap-3">
                <div v-for="task in activeTasks" :key="task.uuid" class="flex flex-col gap-1.5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="text-surface-900 dark:text-surface-0 text-sm font-medium">
                            {{ task.label }}
                        </span>
                        <div class="flex items-center gap-2">
                            <span
                                v-if="task.attempts > 0"
                                class="text-surface-500 dark:text-surface-300 text-xs"
                            >
                                attempt {{ task.attempts }}
                            </span>
                            <Tag :variant="taskVariant(task.status)">
                                {{ humanize(task.status) }}
                            </Tag>
                        </div>
                    </div>
                    <div
                        role="progressbar"
                        :aria-label="`${task.label} progress`"
                        :aria-valuenow="task.progress"
                        aria-valuemin="0"
                        aria-valuemax="100"
                        class="bg-surface-200 dark:bg-surface-800 h-1.5 overflow-hidden rounded-full"
                    >
                        <div
                            class="bg-aq-accent h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none"
                            :style="{ width: `${task.percent}%` }"
                        />
                    </div>
                    <p
                        v-if="task.status === 'failed'"
                        class="text-aq-danger-strong text-xs font-medium"
                    >
                        The provider call failed. Retry the failed step; completed work is kept.
                    </p>
                </div>

                <div
                    v-for="scene in failedWithoutTask"
                    :key="scene.uuid"
                    class="flex flex-col gap-1"
                >
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="text-surface-900 dark:text-surface-0 text-sm font-medium">
                            Scene {{ scene.sceneNumber }} · {{ missingAsset(scene) }}
                        </span>
                        <Tag variant="destructive">Failed</Tag>
                    </div>
                    <p class="text-aq-danger-strong text-xs font-medium">
                        The generation call failed. Retry the missing step; the rest of the
                        storyboard is kept.
                    </p>
                </div>

                <p
                    v-if="activeTasks.length === 0 && failedWithoutTask.length === 0 && inFlight"
                    class="text-surface-600 dark:text-surface-300 text-sm"
                >
                    Waiting for a worker to pick up the next step…
                </p>
            </div>

            <div
                v-if="retryTarget !== null"
                class="border-surface-200 dark:border-surface-800 flex flex-wrap items-center justify-between gap-3 border-t pt-3"
            >
                <p class="text-surface-500 dark:text-surface-300 text-xs">
                    A retry reruns only the failed step; completed work is not billed again.
                </p>
                <Button size="sm" :disabled="pending" @click="emit('retry')">
                    {{ retryLabel }}
                </Button>
            </div>
        </CardContent>
    </Card>
</template>
