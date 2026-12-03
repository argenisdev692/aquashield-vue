<script setup lang="ts">
import { Plus } from '@lucide/vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import NumberField from '@/Components/Forms/NumberField.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/ui/card';
import { useUnsavedChangesWarning, useZodForm } from '@/lib/forms';
import { useDirtyReport } from '@/lib/dirty-report';
import { campaignSceneSchema } from '@/Modules/Campaigns/schemas/campaignScene';

const { campaignUuid } = defineProps<{ campaignUuid: string }>();
const emit = defineEmits<{ dirtyChange: [dirty: boolean] }>();

const { form, errors, submit, submitAttempts, touch, setField } = useZodForm({
    initial: {
        duration: 5,
        voiceover: '',
        visual_description: '',
        image_prompt: '',
        video_prompt: '',
        on_screen_text: '',
        transition: 'cut',
    },
    schema: campaignSceneSchema,
});
useUnsavedChangesWarning(() => form.isDirty);
useDirtyReport(
    () => form.isDirty,
    (dirty) => emit('dirtyChange', dirty),
);

const PROMPTS = [
    { field: 'voiceover', label: 'Voiceover' },
    { field: 'visual_description', label: 'Visual description' },
    { field: 'image_prompt', label: 'Image prompt' },
    { field: 'video_prompt', label: 'Video prompt' },
] as const;

const onSubmit = (): void => {
    submit(() =>
        form.post(`/campaigns/${campaignUuid}/scenes`, {
            preserveScroll: true,
            onSuccess: () => form.resetAndClearErrors(),
        }),
    );
};
</script>

<template>
    <Card class="border-dashed">
        <CardHeader>
            <CardTitle as="h3" class="text-base">Add a scene</CardTitle>
        </CardHeader>
        <CardContent>
            <form class="grid gap-3" novalidate @submit.prevent="onSubmit">
                <FormErrorSummary :errors="errors" :submit-attempts="submitAttempts" />
                <NumberField
                    label="Duration (seconds)"
                    name="new-scene-duration"
                    :min="1"
                    :max="30"
                    :step="1"
                    required
                    :model-value="form.duration"
                    :error="errors.duration"
                    @update:model-value="setField('duration', $event ?? 0)"
                    @blur="touch('duration')"
                />
                <TextareaField
                    v-for="prompt in PROMPTS"
                    :key="prompt.field"
                    :label="prompt.label"
                    :name="`new-scene-${prompt.field}`"
                    :rows="2"
                    maxlength="2000"
                    required
                    :model-value="form[prompt.field]"
                    :error="errors[prompt.field]"
                    @update:model-value="setField(prompt.field, $event)"
                    @blur="touch(prompt.field)"
                />
                <Button type="submit" variant="outline" size="sm" :disabled="form.processing">
                    <Plus class="size-3.5" aria-hidden="true" />
                    Add scene
                </Button>
            </form>
        </CardContent>
    </Card>
</template>
