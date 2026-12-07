<script setup lang="ts">
/** Create and edit share one form; the server stays authoritative. */
import { shallowRef, useTemplateRef } from 'vue';
import { router } from '@inertiajs/vue3';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import StickyFormBar from '@/Components/Forms/StickyFormBar.vue';
import TextField from '@/Components/Forms/TextField.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import UnsavedChangesDialog from '@/Components/Forms/UnsavedChangesDialog.vue';
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/ui/card';
import {
    useFocusFirstInvalid,
    useFocusOnRejection,
    useUnsavedChangesWarning,
    useZodForm,
} from '@/lib/forms';
import { formFailureHandlers } from '@/lib/inertia-errors';
import { useNavigationGuard } from '@/lib/leave-guard';
import { projectTypeForm, projectTypeSchema, type ProjectTypeForm } from '../schemas/projectType';

/* Two roots (form and dialog). */
defineOptions({ inheritAttrs: false });

const { serviceCategories, projectType = undefined } = defineProps<{
    serviceCategories: Shared.Application.DTOs.SelectOptionData[];
    projectType?: Modules.Portfolios.Data.ProjectTypeData;
}>();

/* One project type per instance: the edit page keys this component by uuid. */
const initialType = projectType;
const editing = initialType !== undefined;

const { form, errors, submit, submitAttempts, touch, setField } = useZodForm<ProjectTypeForm>({
    initial: projectTypeForm(serviceCategories, initialType),
    schema: projectTypeSchema,
});

useUnsavedChangesWarning(() => form.isDirty);
const guard = useNavigationGuard(() => form.isDirty);

const submitError = shallowRef<string | null>(null);
const alerts = useTemplateRef<HTMLElement>('alerts');
useFocusOnRejection(
    () => form.processing,
    () => alerts.value,
);
// Each message prints once, under its field; focus lands on the first invalid one.
useFocusFirstInvalid(submitAttempts, errors);

const cancel = (): void => {
    router.visit(
        initialType === undefined ? '/project-types' : `/project-types/${initialType.uuid}`,
    );
};

const onSubmit = (): void => {
    submit(() => {
        submitError.value = null;

        // A 422 fills the fields. Anything else keeps the draft and says why.
        const options = {
            preserveScroll: true,
            preserveState: 'errors' as const,
            ...formFailureHandlers((message) => {
                submitError.value = message;
            }),
        };

        if (initialType === undefined) {
            form.post('/project-types', options);

            return;
        }

        form.put(`/project-types/${initialType.uuid}`, options);
    });
};
</script>

<template>
    <form
        class="mx-auto mt-6 flex max-w-5xl flex-col gap-6"
        novalidate
        :inert="form.processing"
        @submit.prevent="onSubmit"
    >
        <div ref="alerts" class="flex flex-col gap-3 empty:hidden">
            <FormAlert :message="submitError" />
        </div>

        <Card>
            <CardHeader>
                <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent class="grid gap-5 lg:grid-cols-2">
                <TextField
                    label="Title"
                    name="title"
                    required
                    maxlength="255"
                    :autofocus="!editing"
                    hint="Unique within its service category, for example Water damage restoration."
                    :disabled="form.processing"
                    :model-value="form.title"
                    :error="errors.title"
                    @update:model-value="setField('title', $event)"
                    @blur="touch('title')"
                />
                <SelectField
                    label="Service category"
                    name="service_category_uuid"
                    placeholder="Choose a service category"
                    required
                    :options="serviceCategories"
                    :disabled="form.processing"
                    :model-value="form.service_category_uuid || null"
                    :error="errors.service_category_uuid"
                    @update:model-value="setField('service_category_uuid', String($event ?? ''))"
                    @blur="touch('service_category_uuid')"
                />
                <div class="lg:col-span-2">
                    <TextareaField
                        label="Description"
                        name="description"
                        :rows="4"
                        maxlength="5000"
                        :disabled="form.processing"
                        :model-value="form.description"
                        :error="errors.description"
                        @update:model-value="setField('description', $event)"
                        @blur="touch('description')"
                    />
                </div>
            </CardContent>
        </Card>

        <StickyFormBar
            :summary="form.title || 'New project type'"
            :is-dirty="form.isDirty"
            :processing="form.processing"
            :submit-label="editing ? 'Save changes' : 'Create project type'"
            cancel-label="Cancel"
            :idle-label="editing ? 'Project type loaded' : 'New project type'"
            idle-tone="neutral"
            :processing-label="editing ? 'Saving…' : 'Creating…'"
            @cancel="cancel"
        />
    </form>

    <UnsavedChangesDialog :guard="guard" />
</template>
