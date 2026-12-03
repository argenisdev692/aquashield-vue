<script setup lang="ts">
/** The fields of a saved idea, shared by the manual drawer and the edit dialog. */
import SelectField from '@/Components/Forms/SelectField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import type { FormErrorMap } from '@/lib/forms';
import {
    businessGoalOptions,
    funnelStageOptions,
    platformOptions,
    type ManualIdeaForm,
} from '@/Modules/SocialMedia/schemas/socialMedia';

const { values, errors } = defineProps<{ values: ManualIdeaForm; errors: FormErrorMap }>();

const emit = defineEmits<{
    change: [patch: Partial<ManualIdeaForm>];
    blur: [field: keyof ManualIdeaForm];
}>();

const CHOICES = [
    { name: 'platform', label: 'Platform', options: platformOptions, empty: 'Any platform' },
    {
        name: 'funnel_stage',
        label: 'Funnel stage',
        options: funnelStageOptions,
        empty: 'Any stage',
    },
    {
        name: 'business_goal',
        label: 'Business goal',
        options: businessGoalOptions,
        empty: 'Any goal',
    },
] as const;
</script>

<template>
    <div class="flex flex-col gap-4">
        <TextField
            label="Idea title"
            name="title"
            placeholder="Why storm season is the best time to inspect a roof"
            required
            maxlength="500"
            :model-value="values.title"
            :error="errors.title"
            @update:model-value="emit('change', { title: $event })"
            @blur="emit('blur', 'title')"
        />
        <div class="grid gap-4 sm:grid-cols-2">
            <TextField
                label="Niche (optional)"
                name="niche"
                maxlength="255"
                :model-value="values.niche"
                :error="errors.niche"
                @update:model-value="emit('change', { niche: $event })"
            />
            <TextField
                label="Audience (optional)"
                name="audience"
                maxlength="255"
                :model-value="values.audience"
                :error="errors.audience"
                @update:model-value="emit('change', { audience: $event })"
            />
        </div>
        <TextareaField
            label="Angle (optional)"
            name="angle"
            :rows="2"
            maxlength="500"
            :model-value="values.angle"
            :error="errors.angle"
            @update:model-value="emit('change', { angle: $event })"
        />
        <TextareaField
            label="Hook (optional)"
            name="hook"
            :rows="2"
            maxlength="500"
            :model-value="values.hook"
            :error="errors.hook"
            @update:model-value="emit('change', { hook: $event })"
        />
        <div class="grid gap-4 sm:grid-cols-2">
            <TextField
                label="Key trend (optional)"
                name="key_trend"
                maxlength="255"
                :model-value="values.key_trend"
                :error="errors.key_trend"
                @update:model-value="emit('change', { key_trend: $event })"
            />
            <SelectField
                v-for="choice in CHOICES"
                :key="choice.name"
                :label="`${choice.label} (optional)`"
                :name="choice.name"
                :options="choice.options"
                :placeholder="choice.empty"
                :model-value="values[choice.name] || null"
                @update:model-value="emit('change', { [choice.name]: String($event ?? '') })"
            />
        </div>
    </div>
</template>
