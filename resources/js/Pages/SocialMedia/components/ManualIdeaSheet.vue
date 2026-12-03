<script setup lang="ts">
/** "Add manually" is a secondary path, so it is a drawer. Mount only while open. */
import { router } from '@inertiajs/vue3';
import FormSheet from '@/Components/Forms/FormSheet.vue';
import { useDirtyReport } from '@/lib/dirty-report';
import { useZodForm } from '@/lib/forms';
import { manualIdeaEmpty, manualIdeaSchema } from '@/Modules/SocialMedia/schemas/socialMedia';
import IdeaFields from './IdeaFields.vue';

const emit = defineEmits<{ close: []; dirtyChange: [dirty: boolean] }>();

const { form, errors, submit, submitAttempts, touch, setFields } = useZodForm({
    initial: { ...manualIdeaEmpty },
    schema: manualIdeaSchema,
});
useDirtyReport(
    () => form.isDirty,
    (dirty) => emit('dirtyChange', dirty),
);

const onSubmit = (): void => {
    submit(() =>
        form.post('/social-media/ideas', {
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
    <FormSheet
        :open="true"
        title="Add an idea manually"
        description="Your own angle is saved next to the AI suggestions and can be generated the same way."
        :errors="errors"
        :processing="form.processing"
        :is-dirty="form.isDirty"
        :submit-attempts="submitAttempts"
        submit-label="Save idea"
        @update:open="(next) => !next && emit('close')"
        @submit="onSubmit"
    >
        <IdeaFields :values="form" :errors="errors" @change="setFields" @blur="touch" />
    </FormSheet>
</template>
