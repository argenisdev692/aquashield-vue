<script setup lang="ts">
/** The brief of the selected idea and the status of its generation. */
import { computed, shallowRef } from 'vue';
import { Link } from '@inertiajs/vue3';
import { Sparkles, WandSparkles } from '@lucide/vue';
import CheckboxField from '@/Components/Forms/CheckboxField.vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { Tag } from '@/Components/ui/tag';
import { useDirtyReport } from '@/lib/dirty-report';
import { useZodForm } from '@/lib/forms';
import { HttpRequestError } from '@/lib/http';
import type {
    GenerateContentInput,
    SocialMediaContent,
} from '@/Modules/SocialMedia/composables/useSocialMediaStudio';
import {
    brandVoiceOptions,
    businessGoalOptions,
    funnelStageOptions,
    generateSchema,
    imageModeOptions,
    languageOptions,
    providerOptions,
    type GenerateForm,
} from '@/Modules/SocialMedia/schemas/socialMedia';

const { idea, start, startError, generation, generationError, isGenerating, isThisIdea } =
    defineProps<{
        idea: Modules.SocialMedia.Application.DTOs.SocialMediaIdeaData;
        /** The page records which idea this is: the panel may be gone by then. */
        start: (
            input: GenerateContentInput,
            idea: Modules.SocialMedia.Application.DTOs.SocialMediaIdeaData,
        ) => Promise<unknown>;
        /** The failure of the last start, when it belongs to this idea. */
        startError: Error | null;
        generation: SocialMediaContent | undefined;
        generationError: Error | null;
        isGenerating: boolean;
        isThisIdea: boolean;
    }>();

const emit = defineEmits<{
    dismiss: [];
    retry: [];
    dirtyChange: [dirty: boolean];
}>();

const initial: GenerateForm = {
    topic: idea.title,
    provider: 'openai',
    language: 'en',
    business_goal: idea.business_goal ?? 'awareness',
    brand_voice: 'professional',
    funnel_stage: idea.funnel_stage ?? 'tofu',
    angle: idea.angle ?? '',
    hook: idea.hook ?? '',
    key_trend: idea.key_trend ?? '',
    niche: idea.niche ?? '',
    audience: idea.audience ?? '',
    image_mode: 'none',
    generate_voiceover: false,
};
const { form, errors, submit, submitAttempts, touch, setField } = useZodForm({
    initial,
    schema: generateSchema,
});
useDirtyReport(
    () => form.isDirty,
    (dirty) => emit('dirtyChange', dirty),
);

const starting = shallowRef(false);

const run = async (): Promise<void> => {
    starting.value = true;

    try {
        await start(form.data(), idea);
    } catch (cause) {
        if (cause instanceof HttpRequestError) {
            for (const [field, text] of Object.entries(cause.fieldErrors)) {
                if (Object.hasOwn(form.data(), field)) {
                    form.setError(field as keyof GenerateForm, text);
                }
            }
        }
    } finally {
        starting.value = false;
    }
};

const own = computed(() => (isThisIdea ? generation : undefined));
const statusMessage = computed(() => {
    if (!isThisIdea || generationError === null) {
        return null;
    }

    return generationError instanceof HttpRequestError
        ? generationError.message
        : 'The generation status could not be refreshed. Check your connection and retry.';
});
const another = computed(() => isGenerating && !isThisIdea && !starting.value);
const buttonLabel = computed(() => {
    if (!isGenerating) {
        return 'Generate package';
    }

    return another.value ? 'Another generation is running' : 'Generating…';
});

const outcome = computed(() => {
    if (own.value?.status === 'generating') {
        return {
            variant: 'default' as const,
            text: 'The quality loop is running. This page will update automatically.',
        };
    }

    return own.value?.status === 'ready'
        ? {
              variant: 'success' as const,
              text: 'All quality scores passed. Review and publish when ready.',
          }
        : { variant: 'warning' as const, text: 'The best attempt needs review before publishing.' };
});

const SELECTS = [
    { name: 'provider', label: 'Provider', options: providerOptions },
    { name: 'language', label: 'Language', options: languageOptions },
    { name: 'brand_voice', label: 'Brand voice', options: brandVoiceOptions },
    { name: 'funnel_stage', label: 'Funnel stage', options: funnelStageOptions },
    { name: 'business_goal', label: 'Business goal', options: businessGoalOptions },
] as const;

const setImageMode = (value: string | number | null): void => {
    setField('image_mode', value === 'full' || value === 'base' ? value : 'none');
};

const ALERT =
    'border-aq-danger/40 bg-aq-danger/5 text-aq-danger-strong rounded-lg border px-3 py-2 text-sm';
</script>

<template>
    <Card>
        <CardHeader>
            <CardTitle class="flex items-center gap-2">
                <WandSparkles class="text-aq-accent size-4" aria-hidden="true" />
                Generate content
            </CardTitle>
            <CardDescription>
                One package covers LinkedIn, X, Instagram, Facebook and TikTok. The quality loop
                runs in the background.
            </CardDescription>
        </CardHeader>
        <CardContent>
            <form class="flex flex-col gap-4" novalidate @submit.prevent="submit(() => void run())">
                <FormErrorSummary :errors="errors" :submit-attempts="submitAttempts" />
                <p v-if="startError" role="alert" :class="ALERT">{{ startError.message }}</p>
                <div
                    v-if="statusMessage"
                    role="alert"
                    class="flex flex-wrap items-center gap-2"
                    :class="ALERT"
                >
                    <span>{{ statusMessage }}</span>
                    <Button size="sm" variant="outline" @click="emit('retry')">Retry</Button>
                </div>

                <TextField
                    label="Topic"
                    name="topic"
                    required
                    maxlength="255"
                    :model-value="form.topic"
                    :error="errors.topic"
                    @update:model-value="setField('topic', $event)"
                    @blur="touch('topic')"
                />
                <div class="grid gap-4 sm:grid-cols-2">
                    <SelectField
                        v-for="select in SELECTS"
                        :key="select.name"
                        :label="select.label"
                        :name="select.name"
                        :options="select.options"
                        required
                        :model-value="form[select.name]"
                        :error="errors[select.name]"
                        @update:model-value="setField(select.name, String($event ?? ''))"
                    />
                    <SelectField
                        label="Image mode"
                        name="image_mode"
                        hint="Full renders six images; none bills no image call."
                        required
                        :options="imageModeOptions"
                        :model-value="form.image_mode"
                        :error="errors.image_mode"
                        @update:model-value="setImageMode"
                    />
                </div>
                <CheckboxField
                    label="Generate voiceover (TikTok / Instagram)"
                    name="generate_voiceover"
                    hint="Skipped automatically if the speech provider is not configured."
                    :model-value="form.generate_voiceover"
                    @update:model-value="setField('generate_voiceover', $event)"
                />
                <Button
                    type="submit"
                    class="w-full"
                    :disabled="isGenerating"
                    :title="another ? 'Wait for the other generation to finish.' : undefined"
                >
                    <Sparkles class="size-4" aria-hidden="true" />
                    {{ buttonLabel }}
                </Button>
            </form>

            <div
                v-if="own"
                role="status"
                aria-live="polite"
                class="border-aq-content-line bg-surface-50 dark:bg-surface-900 mt-4 rounded-lg border p-3"
            >
                <p class="flex flex-wrap items-center gap-2 text-sm">
                    <Tag :variant="outcome.variant">{{ own.status.replaceAll('_', ' ') }}</Tag>
                    {{ outcome.text }}
                </p>
                <p v-if="own.quality_warning_message !== null" class="text-aq-warning mt-2 text-xs">
                    {{ own.quality_warning_message }}
                </p>
                <div v-if="own.status !== 'generating'" class="mt-3 flex flex-wrap gap-2">
                    <Button as-child size="sm" variant="outline">
                        <Link :href="`/social-media/${own.uuid}/edit`">Review package</Link>
                    </Button>
                    <Button size="sm" variant="ghost" @click="emit('dismiss')">Dismiss</Button>
                </div>
            </div>
        </CardContent>
    </Card>
</template>
