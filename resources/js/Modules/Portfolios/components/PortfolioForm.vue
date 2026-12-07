<script setup lang="ts">
/**
 * Create and edit share one form. The gallery is chosen here only when creating:
 * an existing portfolio edits its gallery in `PortfolioGalleryManager`, which has
 * its own routes. The server stays authoritative.
 */
import { computed, shallowRef, useTemplateRef } from 'vue';
import { router } from '@inertiajs/vue3';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import ImagesDropzone from '@/Components/Forms/ImagesDropzone.vue';
import RadioGroupField from '@/Components/Forms/RadioGroupField.vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import StickyFormBar from '@/Components/Forms/StickyFormBar.vue';
import TextField from '@/Components/Forms/TextField.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import UnsavedChangesDialog from '@/Components/Forms/UnsavedChangesDialog.vue';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import {
    useFocusFirstInvalid,
    useFocusOnRejection,
    useUnsavedChangesWarning,
    useZodForm,
} from '@/lib/forms';
import { formFailureHandlers } from '@/lib/inertia-errors';
import { useNavigationGuard } from '@/lib/leave-guard';
import {
    NO_PROJECT_TYPE,
    PORTFOLIO_MAX_IMAGE_MB,
    PORTFOLIO_MAX_IMAGES,
    portfolioForm,
    portfolioSchema,
    projectTypeValue,
    type PortfolioForm,
} from '../schemas/portfolio';

/* Two roots (form and dialog). */
defineOptions({ inheritAttrs: false });

const {
    projectTypes,
    statuses,
    portfolio = undefined,
} = defineProps<{
    projectTypes: Shared.Application.DTOs.SelectOptionData[];
    statuses: Shared.Application.DTOs.SelectOptionData[];
    portfolio?: Modules.Portfolios.Data.PortfolioData;
}>();

/* One portfolio per instance: the edit page keys this component by uuid. */
const initialPortfolio = portfolio;
const editing = initialPortfolio !== undefined;

const { form, errors, submit, submitAttempts, touch, setField } = useZodForm<PortfolioForm>({
    initial: portfolioForm(projectTypes, initialPortfolio),
    schema: portfolioSchema,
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

const typeOptions = computed(() => [
    { value: NO_PROJECT_TYPE, label: 'No project type' },
    ...projectTypes,
]);

/* The server names the failing file (`images.2`); the dropzone shows the first. */
const imagesError = computed(
    () =>
        errors.value.images ??
        Object.entries(errors.value).find(([field]) => field.startsWith('images.'))?.[1],
);

const setStatus = (value: string | number | null): void => {
    setField('status', value === 'inactive' ? 'inactive' : 'active');
};

const cancel = (): void => {
    router.visit(
        initialPortfolio === undefined ? '/portfolios' : `/portfolios/${initialPortfolio.uuid}`,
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

        if (initialPortfolio === undefined) {
            form.transform((data) => ({
                ...data,
                project_type_uuid: projectTypeValue(data.project_type_uuid),
            })).post('/portfolios', options);

            return;
        }

        // The gallery has its own routes: an update carries the fields only.
        form.transform((data) => ({
            title: data.title,
            description: data.description,
            status: data.status,
            project_type_uuid: projectTypeValue(data.project_type_uuid),
        })).put(`/portfolios/${initialPortfolio.uuid}`, options);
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
                    :disabled="form.processing"
                    :model-value="form.title"
                    :error="errors.title"
                    @update:model-value="setField('title', $event)"
                    @blur="touch('title')"
                />
                <SelectField
                    label="Project type"
                    name="project_type_uuid"
                    :options="typeOptions"
                    hint="Optional. Groups the portfolio by the kind of job."
                    :disabled="form.processing"
                    :model-value="form.project_type_uuid"
                    :error="errors.project_type_uuid"
                    @update:model-value="
                        setField('project_type_uuid', String($event ?? NO_PROJECT_TYPE))
                    "
                    @blur="touch('project_type_uuid')"
                />
                <RadioGroupField
                    label="Status"
                    name="status"
                    required
                    orientation="horizontal"
                    :options="statuses"
                    hint="Active portfolios are shown to the public; inactive ones stay drafts."
                    :disabled="form.processing"
                    :model-value="form.status"
                    :error="errors.status"
                    @update:model-value="setStatus"
                    @blur="touch('status')"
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

        <Card v-if="!editing">
            <CardHeader>
                <CardTitle>Gallery</CardTitle>
                <CardDescription>
                    The first image is the cover. Arrange them now, or reorder them later from the
                    edit screen.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <ImagesDropzone
                    label="Images"
                    name="images"
                    :hint="`JPEG, PNG or WebP, up to ${PORTFOLIO_MAX_IMAGE_MB} MB each. At most ${PORTFOLIO_MAX_IMAGES} images.`"
                    :max-files="PORTFOLIO_MAX_IMAGES"
                    :disabled="form.processing"
                    :files="form.images"
                    :error="imagesError"
                    @update:files="setField('images', $event)"
                    @blur="touch('images')"
                />
            </CardContent>
        </Card>

        <StickyFormBar
            :summary="form.title || 'New portfolio'"
            :is-dirty="form.isDirty"
            :processing="form.processing"
            :submit-label="editing ? 'Save changes' : 'Create portfolio'"
            cancel-label="Cancel"
            :idle-label="editing ? 'Portfolio loaded' : 'New portfolio'"
            idle-tone="neutral"
            :processing-label="editing ? 'Saving…' : 'Uploading and saving…'"
            @cancel="cancel"
        />
    </form>

    <UnsavedChangesDialog :guard="guard" />
</template>
