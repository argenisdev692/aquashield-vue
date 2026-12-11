<script setup lang="ts">
/**
 * Create and edit share one form for the three template kinds. The server stays
 * authoritative: it checks the file by its content and decides whether the owner
 * is still available.
 */
import { computed, shallowRef, useTemplateRef } from 'vue';
import { router } from '@inertiajs/vue3';
import FileDropzone from '@/Components/Forms/FileDropzone.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import StickyFormBar from '@/Components/Forms/StickyFormBar.vue';
import TextField from '@/Components/Forms/TextField.vue';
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
import type { TemplateKindDefinition } from '../kinds';
import {
    TEMPLATE_FILE_ACCEPT,
    TEMPLATE_MAX_FILE_MB,
    templateForm,
    templatePayload,
    templateSchema,
    type TemplateForm,
} from '../schemas/documentTemplate';

/* Two roots (form and dialog). */
defineOptions({ inheritAttrs: false });

const {
    kind,
    owners = [],
    template = undefined,
} = defineProps<{
    kind: TemplateKindDefinition;
    /** The alliance companies or public adjusters on offer; empty for the company's own. */
    owners?: Shared.Application.DTOs.SelectOptionData[];
    template?: Modules.DocumentTemplates.Data.DocumentTemplateData;
}>();

/* One template per instance: the edit page keys this component by uuid. */
const initialTemplate = template;
const editing = initialTemplate !== undefined;
const base = `/${kind.resource}`;

const { form, errors, submit, submitAttempts, touch, setField } = useZodForm<TemplateForm>({
    initial: templateForm(kind, owners, initialTemplate),
    schema: templateSchema({
        creating: !editing,
        owned: kind.owner !== null,
        ownerLabel: kind.owner?.label,
    }),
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

/* The server reports a duplicate owner under the owner's own write field. */
const ownerError = computed(() =>
    kind.owner === null ? undefined : (errors.value.owner_uuid ?? errors.value[kind.owner.field]),
);

const fileHint = computed(() => {
    const limits = `PDF, DOCX or HTML, up to ${TEMPLATE_MAX_FILE_MB} MB.`;

    return initialTemplate === undefined
        ? limits
        : `${limits} Current file: ${initialTemplate.file_name}. Choose one only to replace it.`;
});

const cancel = (): void => {
    router.visit(initialTemplate === undefined ? base : `${base}/${initialTemplate.uuid}`);
};

const onSubmit = (): void => {
    submit(() => {
        submitError.value = null;

        // A 422 fills the fields. Anything else keeps the draft and says why.
        form.transform((values) =>
            templatePayload(kind.owner?.field ?? null, values, initialTemplate !== undefined),
        ).post(initialTemplate === undefined ? base : `${base}/${initialTemplate.uuid}`, {
            forceFormData: true,
            preserveScroll: true,
            preserveState: 'errors' as const,
            ...formFailureHandlers((message) => {
                submitError.value = message;
            }),
        });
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
                    label="Name"
                    name="template_name"
                    required
                    maxlength="255"
                    :autofocus="!editing"
                    :disabled="form.processing"
                    :model-value="form.template_name"
                    :error="errors.template_name"
                    @update:model-value="setField('template_name', $event)"
                    @blur="touch('template_name')"
                />
                <TextField
                    label="Type"
                    name="template_type"
                    required
                    maxlength="100"
                    hint="Groups templates in the list, for example “Agreement”."
                    :disabled="form.processing"
                    :model-value="form.template_type"
                    :error="errors.template_type"
                    @update:model-value="setField('template_type', $event)"
                    @blur="touch('template_type')"
                />
                <SelectField
                    v-if="kind.owner !== null"
                    :label="kind.owner.label"
                    name="owner_uuid"
                    required
                    :options="owners"
                    :placeholder="kind.owner.placeholder"
                    :hint="kind.owner.hint"
                    :disabled="form.processing"
                    :model-value="form.owner_uuid === '' ? null : form.owner_uuid"
                    :error="ownerError"
                    @update:model-value="setField('owner_uuid', String($event ?? ''))"
                    @blur="touch('owner_uuid')"
                />
                <div class="lg:col-span-2">
                    <TextField
                        label="Description"
                        name="template_description"
                        maxlength="255"
                        :disabled="form.processing"
                        :model-value="form.template_description"
                        :error="errors.template_description"
                        @update:model-value="setField('template_description', $event)"
                        @blur="touch('template_description')"
                    />
                </div>
            </CardContent>
        </Card>

        <Card>
            <CardHeader>
                <CardTitle>File</CardTitle>
                <CardDescription>
                    The file is stored privately and handed out through a link that expires.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <FileDropzone
                    label="Template file"
                    name="file"
                    :required="!editing"
                    :accept="TEMPLATE_FILE_ACCEPT"
                    :max-size-mb="TEMPLATE_MAX_FILE_MB"
                    :hint="fileHint"
                    :disabled="form.processing"
                    :files="form.file"
                    :error="errors.file"
                    @update:files="setField('file', $event)"
                    @blur="touch('file')"
                />
                <p
                    v-if="form.file[0] !== undefined"
                    class="text-surface-600 dark:text-surface-300 mt-3 text-sm break-all"
                >
                    Selected: {{ form.file[0].name }}
                </p>
            </CardContent>
        </Card>

        <StickyFormBar
            :summary="form.template_name || `New ${kind.singular}`"
            :is-dirty="form.isDirty"
            :processing="form.processing"
            :submit-label="editing ? 'Save changes' : `Create ${kind.singular}`"
            cancel-label="Cancel"
            :idle-label="editing ? 'Template loaded' : 'New template'"
            idle-tone="neutral"
            :processing-label="editing ? 'Saving…' : 'Uploading and saving…'"
            @cancel="cancel"
        />
    </form>

    <UnsavedChangesDialog :guard="guard" />
</template>
