<script setup lang="ts">
/** Draft an article with AI, review it, then copy it into the form. */
import { computed, shallowRef } from 'vue';
import {
    CornerDownRight,
    Image as ImageIcon,
    RotateCcw,
    Sparkles,
    WandSparkles,
} from '@lucide/vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/Components/ui/dialog';
import {
    usePostAiStudio,
    type PostAiDraft,
    type PostAiTopicIdea,
    type PostImageMode,
} from '../composables/usePostAiStudio';

type Provider = Modules.Post.Application.DTOs.PostAiProviderOptionData;

const {
    aiOptions,
    categoryUuid,
    disabled = false,
} = defineProps<{
    aiOptions: Modules.Post.Application.DTOs.PostAiOptionsData;
    categoryUuid: string;
    disabled?: boolean;
}>();

const emit = defineEmits<{ apply: [draft: PostAiDraft, generationUuid: string] }>();

const IMAGE_MODES = [
    { value: 'full', label: 'Branded cover — text and artwork' },
    { value: 'base', label: 'Background plate only' },
    { value: 'none', label: 'No image call — prompts only' },
];

const providerLabel = (option: Provider): string => {
    const notes = [
        ...(option.is_default ? ['default'] : []),
        ...(option.reserved_for_evaluation ? ['reserved for quality review'] : []),
        ...(!option.reserved_for_evaluation && !option.configured ? ['not configured'] : []),
    ];

    return notes.length === 0 ? option.label : `${option.label} — ${notes.join(', ')}`;
};

const open = shallowRef(false);
const provider = shallowRef(
    aiOptions.providers.find((option) => option.is_default)?.value ??
        aiOptions.providers[0]?.value ??
        '',
);
const topic = shallowRef('');
const angle = shallowRef('');
const keyTrend = shallowRef('');
const imageMode = shallowRef<PostImageMode>('full');

const {
    topicIdeas,
    topicsError,
    isResearching,
    findTopics,
    generate,
    startError,
    generation,
    statusError,
    isGenerating,
    reset,
} = usePostAiStudio();

const providerOptions = computed(() =>
    aiOptions.providers.map((option) => ({
        value: option.value,
        label: providerLabel(option),
        disabled: !option.configured || option.reserved_for_evaluation,
    })),
);
const selected = computed(
    () => aiOptions.providers.find((option) => option.value === provider.value) ?? null,
);
const defaultWriter = computed(
    () => aiOptions.providers.find((option) => option.is_default) ?? selected.value,
);
const usable = computed(
    () => !!selected.value?.configured && !selected.value.reserved_for_evaluation,
);
const canGenerate = computed(
    () => usable.value && topic.value.trim() !== '' && !isGenerating.value && !disabled,
);
const canResearch = computed(
    () => usable.value && categoryUuid !== '' && !isResearching.value && !disabled,
);
const result = computed(() => (generation.value?.is_terminal ? generation.value.result : null));
const progress = computed(() => Math.min(100, Math.max(0, generation.value?.progress ?? 0)));
const errors = computed(() =>
    [startError.value, statusError.value].filter((error): error is Error => error !== null),
);

const choose = (idea: PostAiTopicIdea): void => {
    topic.value = idea.title;
    angle.value = idea.angle;
    keyTrend.value = idea.key_trend;
};

const research = (): void => {
    if (canResearch.value) {
        findTopics({
            category_uuid: categoryUuid,
            topic: topic.value.trim() || null,
            provider: provider.value,
        });
    }
};

const run = (): void => {
    if (canGenerate.value) {
        generate({
            topic: topic.value.trim(),
            angle: angle.value.trim() || null,
            key_trend: keyTrend.value.trim() || null,
            image_mode: imageMode.value,
            provider: provider.value,
        });
    }
};

const apply = (): void => {
    if (result.value !== null && generation.value !== undefined) {
        emit('apply', result.value, generation.value.uuid);
        open.value = false;
    }
};

const startOver = (): void => {
    reset();
    topic.value = '';
    angle.value = '';
    keyTrend.value = '';
};

const scores = computed(() =>
    result.value === null
        ? []
        : [
              { label: 'SEO', value: result.value.seo_score },
              { label: 'E-E-A-T', value: result.value.eeat_score },
              { label: 'Human writing', value: result.value.human_writing_index },
              { label: 'AI risk', value: result.value.ai_detection_risk },
          ],
);

const setImageMode = (value: string | number | null): void => {
    if (value === 'full' || value === 'base' || value === 'none') {
        imageMode.value = value;
    }
};

const ALERT = 'bg-aq-danger/10 text-aq-danger-strong rounded-lg p-3 text-xs';
const NOTICE = 'bg-aq-warning/10 text-aq-warning-strong rounded-lg p-3 text-xs';
const MUTED = 'text-surface-500 dark:text-surface-300 text-xs';
</script>

<template>
    <Card class="border-aq-accent/30 bg-aq-accent/5">
        <CardHeader>
            <CardTitle class="flex items-center gap-2">
                <Sparkles class="text-aq-accent-text size-4" aria-hidden="true" />
                Write with AI
            </CardTitle>
            <CardDescription>
                Draft the article and its cover in one reviewed run, then edit it here before
                saving. Nothing publishes automatically.
            </CardDescription>
        </CardHeader>
        <CardContent class="flex flex-wrap items-center justify-between gap-3">
            <p :class="MUTED">Default writer: {{ defaultWriter?.label ?? 'not configured' }}</p>
            <Button
                size="sm"
                :disabled="disabled || aiOptions.providers.length === 0"
                @click="open = true"
            >
                <WandSparkles aria-hidden="true" />
                Generate a draft
            </Button>
        </CardContent>
    </Card>

    <Dialog v-model:open="open">
        <DialogContent class="max-h-[88vh] overflow-y-auto sm:max-w-3xl">
            <DialogHeader>
                <DialogTitle>Draft with AI</DialogTitle>
                <DialogDescription>
                    Pick the writing provider, research a topic, then generate a draft with an
                    optional branded cover. You review every field before it touches the form.
                </DialogDescription>
            </DialogHeader>

            <div class="grid gap-4 md:grid-cols-2">
                <SelectField
                    label="AI provider"
                    name="ai_provider"
                    hint="Model ids stay pinned per provider. The reviewer always runs on a different provider."
                    placeholder="Choose a provider"
                    :options="providerOptions"
                    :model-value="provider"
                    @update:model-value="provider = String($event ?? '')"
                />
                <SelectField
                    label="Cover mode"
                    name="ai_image_mode"
                    :hint="`Cover model: ${aiOptions.image_provider} · ${aiOptions.image_model} (${aiOptions.image_size}).`"
                    :options="IMAGE_MODES"
                    :disabled="isGenerating || disabled"
                    :model-value="imageMode"
                    @update:model-value="setImageMode"
                />
            </div>

            <p v-if="selected?.reserved_for_evaluation" role="status" :class="NOTICE">
                {{ selected.label }} is reserved for the independent quality review. Choose another
                provider to write with.
            </p>
            <p v-if="selected && !selected.configured" role="alert" :class="ALERT">
                No API key is configured for {{ selected.label }}. Set it in the environment before
                generating.
            </p>

            <div class="flex flex-col gap-4">
                <div class="flex flex-col gap-2 sm:flex-row sm:items-end">
                    <div class="min-w-0 flex-1">
                        <TextField
                            v-model="topic"
                            label="Topic"
                            name="ai_topic"
                            placeholder="How to document water damage correctly"
                            maxlength="255"
                            required
                            :disabled="isGenerating || disabled"
                        />
                    </div>
                    <Button variant="outline" :disabled="!canResearch" @click="research">
                        <Sparkles aria-hidden="true" />
                        {{ isResearching ? 'Researching…' : 'Find topics' }}
                    </Button>
                </div>

                <p v-if="categoryUuid === ''" role="status" :class="MUTED">
                    Choose an active category first — topic research is scoped to it.
                </p>
                <p v-if="topicsError" role="alert" :class="ALERT">{{ topicsError.message }}</p>

                <section
                    v-if="topicIdeas && topicIdeas.length > 0"
                    aria-label="Topic ideas"
                    class="border-aq-content-line rounded-xl border"
                >
                    <header
                        class="border-aq-content-line text-surface-600 dark:text-surface-300 border-b px-3 py-2 text-xs font-medium"
                    >
                        Research-backed ideas — choose one to fill the topic fields.
                    </header>
                    <ul class="max-h-64 overflow-y-auto p-1">
                        <li v-for="(idea, index) in topicIdeas" :key="`${index}-${idea.title}`">
                            <button
                                type="button"
                                class="hover:bg-surface-50 focus-visible:outline-aq-focus dark:hover:bg-surface-800 flex w-full flex-col gap-1 rounded-lg p-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
                                @click="choose(idea)"
                            >
                                <span
                                    class="text-surface-900 dark:text-surface-0 flex items-start gap-2 text-sm font-medium"
                                >
                                    <CornerDownRight
                                        class="text-aq-accent-text mt-0.5 size-3.5 shrink-0"
                                        aria-hidden="true"
                                    />
                                    {{ idea.title }}
                                </span>
                                <span class="pl-5.5" :class="MUTED">
                                    {{ idea.hook }} · Virality {{ idea.estimated_virality }} · ROI
                                    {{ idea.estimated_roi }} · E-E-A-T {{ idea.eeat_potential }}
                                </span>
                            </button>
                        </li>
                    </ul>
                </section>

                <div class="grid gap-4 md:grid-cols-2">
                    <TextField
                        v-model="angle"
                        label="Angle"
                        name="ai_angle"
                        placeholder="Prevention"
                        maxlength="500"
                        :disabled="isGenerating || disabled"
                    />
                    <TextField
                        v-model="keyTrend"
                        label="Key trend"
                        name="ai_key_trend"
                        placeholder="Predictive inspections"
                        maxlength="255"
                        :disabled="isGenerating || disabled"
                    />
                </div>

                <div class="flex flex-wrap items-center gap-3">
                    <Button :disabled="!canGenerate" @click="run">
                        <WandSparkles aria-hidden="true" />
                        {{ isGenerating ? 'Generating…' : 'Generate draft and cover' }}
                    </Button>
                    <Button variant="ghost" :disabled="isGenerating || disabled" @click="startOver">
                        <RotateCcw aria-hidden="true" />
                        Start over
                    </Button>
                    <span :class="MUTED">
                        Daily budget: {{ aiOptions.daily_generations }} drafts ·
                        {{ aiOptions.daily_topic_requests }} topic requests per user.
                    </span>
                </div>

                <p v-for="error in errors" :key="error.message" role="alert" :class="ALERT">
                    {{ error.message }}
                </p>

                <section
                    v-if="generation"
                    aria-label="Generation progress"
                    class="border-aq-content-line rounded-xl border p-3"
                >
                    <div class="flex flex-wrap items-baseline justify-between gap-2">
                        <p class="text-surface-900 dark:text-surface-0 text-sm font-medium">
                            {{ generation.label }}
                        </p>
                        <p :class="MUTED">
                            {{ generation.status.replaceAll('_', ' ') }}
                            <template v-if="generation.max_iterations > 0">
                                · review {{ generation.iteration }}/{{ generation.max_iterations }}
                            </template>
                        </p>
                    </div>
                    <div
                        role="progressbar"
                        aria-label="Generation progress"
                        aria-valuemin="0"
                        aria-valuemax="100"
                        :aria-valuenow="progress"
                        class="bg-surface-100 dark:bg-surface-800 mt-2 h-1.5 overflow-hidden rounded-full"
                    >
                        <span
                            class="bg-aq-accent block h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none"
                            :style="{ width: `${progress}%` }"
                        />
                    </div>
                    <p v-if="generation.stage_message !== null" class="mt-2" :class="MUTED">
                        {{ generation.stage_message }}
                    </p>
                    <p
                        v-if="generation.error_message !== null"
                        role="alert"
                        class="text-aq-danger-strong mt-2 text-xs"
                    >
                        {{ generation.error_message }}
                    </p>
                </section>

                <section
                    v-if="result"
                    aria-label="Generated draft"
                    class="border-aq-accent/40 flex flex-col gap-4 rounded-xl border p-4"
                >
                    <div class="flex flex-wrap items-start justify-between gap-3">
                        <div class="min-w-0">
                            <h3 class="text-surface-900 dark:text-surface-0 text-sm font-semibold">
                                {{ result.title }}
                            </h3>
                            <p class="mt-1" :class="MUTED">
                                Written by {{ result.provider }} · reviewed by
                                {{ result.evaluator_provider }} · {{ result.iterations_required }}
                                {{ result.iterations_required === 1 ? 'iteration' : 'iterations' }}
                            </p>
                        </div>
                        <Button size="sm" @click="apply">
                            <CornerDownRight aria-hidden="true" />
                            Use this draft
                        </Button>
                    </div>

                    <p v-if="result.quality_warning" role="status" :class="NOTICE">
                        {{
                            result.quality_warning_message ??
                            'The review did not clear every threshold. Edit before publishing.'
                        }}
                    </p>
                    <p v-if="result.image_error !== null" role="alert" :class="NOTICE">
                        The text draft is ready, but the cover failed: {{ result.image_error }}
                    </p>
                    <img
                        v-if="result.cover_image_url !== null"
                        :src="result.cover_image_url"
                        :alt="`Generated cover for ${result.title}`"
                        class="aspect-video w-full rounded-lg object-cover"
                    />
                    <p v-else class="flex items-center gap-2" :class="MUTED">
                        <ImageIcon class="size-4" aria-hidden="true" />
                        No cover was rendered in this run.
                    </p>

                    <dl class="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                        <div v-for="score in scores" :key="score.label" class="flex flex-col gap-1">
                            <dt class="text-surface-700 dark:text-surface-200 font-medium">
                                {{ score.label }}
                            </dt>
                            <dd class="text-surface-500 dark:text-surface-300 tabular-nums">
                                {{ Math.min(100, Math.max(0, score.value)) }}/100
                            </dd>
                        </div>
                    </dl>

                    <details
                        v-if="result.optimization_suggestions.length > 0"
                        class="text-surface-600 dark:text-surface-300 text-xs"
                    >
                        <summary class="cursor-pointer font-medium">
                            Review suggestions ({{ result.optimization_suggestions.length }})
                        </summary>
                        <ul class="mt-2 list-disc space-y-1 pl-5">
                            <li
                                v-for="(suggestion, index) in result.optimization_suggestions"
                                :key="index"
                            >
                                {{ suggestion }}
                            </li>
                        </ul>
                    </details>
                </section>
            </div>

            <DialogFooter>
                <p class="mr-auto" :class="MUTED">
                    Applying a draft fills the form and links this post to the generation so the AI
                    metadata and cover are kept on save.
                </p>
                <Button variant="outline" @click="open = false">Close</Button>
            </DialogFooter>
        </DialogContent>
    </Dialog>
</template>
