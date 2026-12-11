<script setup lang="ts">
/**
 * Create and edit share one form. The server stays authoritative: it checks the
 * file by its content and decides who may change it.
 */
import { shallowRef, useTemplateRef } from 'vue';
import { router } from '@inertiajs/vue3';
import FileDropzone from '@/Components/Forms/FileDropzone.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import StickyFormBar from '@/Components/Forms/StickyFormBar.vue';
import TextField from '@/Components/Forms/TextField.vue';
import UnsavedChangesDialog from '@/Components/Forms/UnsavedChangesDialog.vue';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { formatBytes } from '@/lib/files';
import {
    useFocusFirstInvalid,
    useFocusOnRejection,
    useUnsavedChangesWarning,
    useZodForm,
} from '@/lib/forms';
import { formFailureHandlers } from '@/lib/inertia-errors';
import { useNavigationGuard } from '@/lib/leave-guard';
import {
    ESX_FILE_ACCEPT,
    ESX_MAX_FILE_MB,
    ESX_NAME_MAX_LENGTH,
    esxFileForm,
    esxFilePayload,
    esxFileSchema,
    type EsxFileForm as EsxFileFormValues,
} from '../schemas/esxFile';

/* Two roots (form and dialog). */
defineOptions({ inheritAttrs: false });

const { file = undefined } = defineProps<{
    file?: Modules.EsxFiles.Data.EsxFileData;
}>();

/* One file per instance: the edit page keys this component by uuid. */
const initialFile = file;
const editing = initialFile !== undefined;
const BASE = '/esx-files';

const { form, errors, submit, submitAttempts, touch, setField } = useZodForm<EsxFileFormValues>({
    initial: esxFileForm(initialFile),
    schema: esxFileSchema({ creating: !editing }),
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

const fileHint = editing
    ? `An .esx estimate, up to ${ESX_MAX_FILE_MB} MB. Current file: ${initialFile.file_name} (${formatBytes(initialFile.file_size)}). Choose one only to replace it.`
    : `An .esx estimate exported from Xactimate, up to ${ESX_MAX_FILE_MB} MB.`;

const nameHint = editing
    ? 'Shown in the list and used as the download name.'
    : 'Optional. Leave it empty to use the name of the file.';

const cancel = (): void => {
    router.visit(initialFile === undefined ? BASE : `${BASE}/${initialFile.uuid}`);
};

const onSubmit = (): void => {
    submit(() => {
        submitError.value = null;

        // A 422 fills the fields. Anything else keeps the draft and says why.
        form.transform((values) => esxFilePayload(values, editing)).post(
            initialFile === undefined ? BASE : `${BASE}/${initialFile.uuid}`,
            {
                forceFormData: true,
                preserveScroll: true,
                preserveState: 'errors' as const,
                ...formFailureHandlers((message) => {
                    submitError.value = message;
                }),
            },
        );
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
                <CardTitle>Estimate file</CardTitle>
                <CardDescription>
                    The estimate holds the insured’s personal data. It is stored privately and
                    handed out through a link that expires after five minutes.
                </CardDescription>
            </CardHeader>
            <CardContent class="flex flex-col gap-5">
                <FileDropzone
                    label="ESX file"
                    name="file"
                    :required="!editing"
                    :accept="ESX_FILE_ACCEPT"
                    :max-size-mb="ESX_MAX_FILE_MB"
                    :hint="fileHint"
                    :disabled="form.processing"
                    :files="form.file"
                    :error="errors.file"
                    @update:files="setField('file', $event)"
                    @blur="touch('file')"
                />
                <p
                    v-if="form.file[0] !== undefined"
                    class="text-surface-600 dark:text-surface-300 text-sm break-all"
                >
                    Selected: {{ form.file[0].name }} ({{ formatBytes(form.file[0].size) }})
                </p>
                <TextField
                    label="Name"
                    name="file_name"
                    :maxlength="String(ESX_NAME_MAX_LENGTH)"
                    :hint="nameHint"
                    :autofocus="editing"
                    :disabled="form.processing"
                    :model-value="form.file_name"
                    :error="errors.file_name"
                    @update:model-value="setField('file_name', $event)"
                    @blur="touch('file_name')"
                />
            </CardContent>
        </Card>

        <StickyFormBar
            :summary="
                form.file_name || form.file[0]?.name || initialFile?.file_name || 'New ESX file'
            "
            :is-dirty="form.isDirty"
            :processing="form.processing"
            :submit-label="editing ? 'Save changes' : 'Upload file'"
            cancel-label="Cancel"
            :idle-label="editing ? 'File loaded' : 'New file'"
            idle-tone="neutral"
            :processing-label="editing ? 'Saving…' : 'Uploading…'"
            @cancel="cancel"
        />
    </form>

    <UnsavedChangesDialog :guard="guard" />
</template>
