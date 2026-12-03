<script setup lang="ts">
/** Edit a saved idea. Mount it only while open. */
import { router } from '@inertiajs/vue3';
import FormDialog from '@/Components/Forms/FormDialog.vue';
import { useZodForm } from '@/lib/forms';
import { manualIdeaSchema } from '@/Modules/SocialMedia/schemas/socialMedia';
import IdeaFields from './IdeaFields.vue';

const { idea } = defineProps<{
    idea: Modules.SocialMedia.Application.DTOs.SocialMediaIdeaData;
}>();
const emit = defineEmits<{ close: [] }>();

const { form, errors, submit, submitAttempts, touch, setFields } = useZodForm({
    initial: {
        title: idea.title,
        niche: idea.niche ?? '',
        angle: idea.angle ?? '',
        hook: idea.hook ?? '',
        key_trend: idea.key_trend ?? '',
        audience: idea.audience ?? '',
        platform: idea.platform ?? '',
        funnel_stage: idea.funnel_stage ?? '',
        business_goal: idea.business_goal ?? '',
    },
    schema: manualIdeaSchema,
});

const onSubmit = (): void => {
    submit(() =>
        form.put(`/social-media/ideas/${idea.uuid}`, {
            preserveScroll: true,
            onSuccess: () => {
                emit('close');
                router.reload({ only: ['ideas'] });
            },
        }),
    );
};
</script>

<template>
    <FormDialog
        :open="true"
        title="Edit idea"
        description="Changes apply to the saved idea. Existing generated content is not modified."
        :errors="errors"
        :processing="form.processing"
        :is-dirty="form.isDirty"
        :submit-attempts="submitAttempts"
        submit-label="Save idea"
        @update:open="(next) => !next && emit('close')"
        @submit="onSubmit"
    >
        <IdeaFields :values="form" :errors="errors" @change="setFields" @blur="touch" />
    </FormDialog>
</template>
