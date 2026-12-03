<script setup lang="ts">
/** The brief form. Script generation is billed; every later stage waits for approval. */
import { shallowRef } from 'vue';
import { Head, Link } from '@inertiajs/vue3';
import { ArrowLeft, Sparkles } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import AppButton from '@/Components/Forms/AppButton.vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import UnsavedChangesDialog from '@/Components/Forms/UnsavedChangesDialog.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { useUnsavedChangesWarning, useZodForm } from '@/lib/forms';
import { useNavigationGuard } from '@/lib/leave-guard';
import { BRIEF_PRESETS, presetById, type BriefPreset } from '@/Modules/Campaigns/briefPresets';
import { campaignBriefSchema, type CampaignBriefForm } from '@/Modules/Campaigns/schemas/campaign';

defineOptions({ layout: AppLayout, inheritAttrs: false });

type ChoiceField =
    | 'business_goal'
    | 'brand_voice'
    | 'funnel_stage'
    | 'language'
    | 'platform'
    | 'ad_format'
    | 'aspect_ratio'
    | 'provider';

const options = (...pairs: [string, string][]) => pairs.map(([value, label]) => ({ value, label }));

/* Rows of the form: each inner list shares one responsive grid. */
const CHOICES: {
    grid: string;
    fields: { name: ChoiceField; label: string; options: { value: string; label: string }[] }[];
}[] = [
    {
        grid: 'sm:grid-cols-2',
        fields: [
            {
                name: 'business_goal',
                label: 'Objective',
                options: options(
                    ['awareness', 'Awareness'],
                    ['engagement', 'Engagement'],
                    ['leads', 'Lead generation'],
                    ['sales', 'Conversions'],
                    ['retention', 'Retention / retargeting'],
                ),
            },
            {
                name: 'funnel_stage',
                label: 'Funnel stage',
                options: options(
                    ['tofu', 'TOFU — awareness'],
                    ['mofu', 'MOFU — consideration'],
                    ['bofu', 'BOFU — conversion'],
                    ['loyalty', 'Loyalty — retention'],
                ),
            },
        ],
    },
    {
        grid: 'sm:grid-cols-2',
        fields: [
            {
                name: 'brand_voice',
                label: 'Tone',
                options: options(
                    ['professional', 'Professional'],
                    ['conversational', 'Conversational'],
                    ['trendy', 'Trendy'],
                    ['inspirational', 'Inspirational'],
                    ['humorous', 'Humorous'],
                ),
            },
            {
                name: 'language',
                label: 'Language',
                options: options(
                    ['es', 'Español (LatAm neutro)'],
                    ['en', 'English'],
                    ['pt-PT', 'Português (Portugal)'],
                ),
            },
        ],
    },
    {
        grid: 'sm:grid-cols-2',
        fields: [
            {
                name: 'platform',
                label: 'Platform',
                options: options(
                    ['both', 'Facebook + Instagram'],
                    ['instagram', 'Instagram'],
                    ['facebook', 'Facebook'],
                ),
            },
            {
                name: 'ad_format',
                label: 'Format',
                options: options(
                    ['reel', 'Reel / Short (9:16)'],
                    ['story', 'Story (9:16)'],
                    ['feed', 'Feed'],
                    ['carousel', 'Carousel'],
                    ['lead_form', 'Lead form'],
                ),
            },
        ],
    },
    {
        grid: 'sm:grid-cols-2',
        fields: [
            {
                name: 'aspect_ratio',
                label: 'Aspect ratio',
                options: options(
                    ['9:16', '9:16 — vertical'],
                    ['1:1', '1:1 — square'],
                    ['16:9', '16:9 — landscape'],
                ),
            },
            {
                name: 'provider',
                label: 'Writing model',
                options: options(
                    ['openai', 'OpenAI'],
                    ['anthropic', 'Anthropic'],
                    ['gemini', 'Gemini'],
                ),
            },
        ],
    },
];

const DURATIONS = [15, 30, 60].map((value) => ({ value, label: `${value} seconds` }));

const initial: CampaignBriefForm = {
    topic: 'Storm and hail damage — Houston',
    brief: presetById('option-1').brief,
    service: 'Roof repair, water damage restoration and mold remediation',
    offer: 'Free inspection',
    audience: 'Homeowners in Houston and surrounding areas',
    additional_instructions: '',
    business_goal: 'awareness',
    brand_voice: 'professional',
    funnel_stage: 'tofu',
    language: 'es',
    platform: 'both',
    ad_format: 'reel',
    aspect_ratio: '9:16',
    target_duration: 30,
    provider: 'openai',
};

const { form, errors, submit, submitAttempts, touch, setField, setFields } = useZodForm({
    initial,
    schema: campaignBriefSchema,
});
const guard = useNavigationGuard(() => form.isDirty);
useUnsavedChangesWarning(() => form.isDirty);

const presetId = shallowRef<BriefPreset['id']>('option-1');
const presetOptions = BRIEF_PRESETS.map((preset) => ({ value: preset.id, label: preset.label }));

const GOAL_BY_PRESET: Partial<Record<BriefPreset['id'], CampaignBriefForm['business_goal']>> = {
    'option-2': 'sales',
    'option-3': 'leads',
};

const applyPreset = (value: string | number | null): void => {
    const preset = BRIEF_PRESETS.find((candidate) => candidate.id === value);

    if (preset === undefined) {
        return;
    }

    presetId.value = preset.id;
    setFields({
        brief: preset.brief,
        funnel_stage: preset.stage,
        business_goal: GOAL_BY_PRESET[preset.id] ?? 'awareness',
    });
};

/* The option lists are the enum values, so a picked value is always valid. */
const choose = (name: ChoiceField, value: string | number | null): void => {
    if (value !== null) {
        setFields({ [name]: String(value) } as Partial<CampaignBriefForm>);
    }
};

const STEPS = [
    [
        '1. Script draft.',
        'The AI writes the hook, narration, scene timeline, image prompts and video prompts.',
    ],
    [
        '2. Your approval.',
        'The script call is billed when generation starts. No image, voice or video work runs until you click “Approve script & storyboard”. You can edit every scene first.',
    ],
    ['3. Assets.', 'Images and voiceover are generated per scene, and only after that approval.'],
    [
        '4. Video.',
        'A second confirmation shows the model, resolution, duration and estimated cost before Kling is called.',
    ],
] as const;
</script>

<template>
    <Head title="New campaign" />
    <PageHeader
        title="New AI campaign"
        subtitle="Write the brief, choose the market and let the AI draft the script and storyboard."
    >
        <template #actions>
            <Button as-child variant="outline" size="header">
                <Link href="/campaigns">
                    <ArrowLeft class="size-4" aria-hidden="true" />
                    Back to campaigns
                </Link>
            </Button>
        </template>
    </PageHeader>

    <div class="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Card>
            <CardHeader>
                <CardTitle class="flex items-center gap-2">
                    <Sparkles class="text-aq-accent size-4" aria-hidden="true" />
                    Campaign brief
                </CardTitle>
                <CardDescription>
                    The AI writes the script and storyboard, then waits for your approval before any
                    paid image, voice or video generation.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <form
                    class="flex flex-col gap-4"
                    novalidate
                    @submit.prevent="submit(() => form.post('/campaigns'))"
                >
                    <FormErrorSummary :errors="errors" :submit-attempts="submitAttempts" />

                    <SelectField
                        label="Brief preset"
                        name="preset"
                        :options="presetOptions"
                        hint="Selecting a preset replaces the brief, objective and funnel stage. The brief text stays in the ad language; you can still edit every field."
                        :model-value="presetId"
                        @update:model-value="applyPreset"
                    />
                    <TextField
                        label="Campaign name"
                        name="topic"
                        required
                        maxlength="255"
                        :model-value="form.topic"
                        :error="errors.topic"
                        @update:model-value="setField('topic', $event)"
                        @blur="touch('topic')"
                    />
                    <TextareaField
                        label="Brief"
                        name="brief"
                        hint="The offer, the market and the promise. The AI uses this as the source of truth."
                        required
                        :rows="8"
                        maxlength="5000"
                        :model-value="form.brief"
                        :error="errors.brief"
                        @update:model-value="setField('brief', $event)"
                        @blur="touch('brief')"
                    />
                    <div class="grid gap-4 sm:grid-cols-2">
                        <TextField
                            label="Service / product"
                            name="service"
                            maxlength="255"
                            :model-value="form.service"
                            :error="errors.service"
                            @update:model-value="setField('service', $event)"
                        />
                        <TextField
                            label="Offer"
                            name="offer"
                            maxlength="255"
                            :model-value="form.offer"
                            :error="errors.offer"
                            @update:model-value="setField('offer', $event)"
                        />
                    </div>
                    <TextField
                        label="Target audience"
                        name="audience"
                        maxlength="255"
                        :model-value="form.audience"
                        :error="errors.audience"
                        @update:model-value="setField('audience', $event)"
                    />
                    <div
                        v-for="(row, index) in CHOICES"
                        :key="index"
                        class="grid gap-4"
                        :class="row.grid"
                    >
                        <SelectField
                            v-for="field in row.fields"
                            :key="field.name"
                            :label="field.label"
                            :name="field.name"
                            :options="field.options"
                            required
                            :model-value="form[field.name]"
                            :error="errors[field.name]"
                            @update:model-value="choose(field.name, $event)"
                        />
                    </div>
                    <SelectField
                        label="Duration"
                        name="target_duration"
                        :options="DURATIONS"
                        required
                        :model-value="form.target_duration"
                        :error="errors.target_duration"
                        @update:model-value="setField('target_duration', Number($event ?? 30))"
                    />
                    <TextareaField
                        label="Additional instructions"
                        name="additional_instructions"
                        hint="Anything the AI must respect: proof points, words to avoid, local references."
                        :rows="4"
                        maxlength="2000"
                        :model-value="form.additional_instructions"
                        :error="errors.additional_instructions"
                        @update:model-value="setField('additional_instructions', $event)"
                    />
                    <div class="flex justify-end">
                        <AppButton type="submit" shine :loading="form.processing">
                            Generate script & storyboard
                        </AppButton>
                    </div>
                </form>
            </CardContent>
        </Card>

        <Card class="h-fit">
            <CardHeader>
                <CardTitle>What happens next</CardTitle>
            </CardHeader>
            <CardContent class="text-surface-600 dark:text-surface-300 flex flex-col gap-4 text-sm">
                <p v-for="[title, body] in STEPS" :key="title">
                    <strong class="text-surface-900 dark:text-surface-0">{{ title }}</strong>
                    {{ body }}
                </p>
            </CardContent>
        </Card>
    </div>

    <UnsavedChangesDialog :guard="guard" />
</template>
