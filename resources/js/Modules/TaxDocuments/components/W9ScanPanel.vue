<script setup lang="ts">
/**
 * Filing a form its payee signed on paper. The scan is the payee's own signature:
 * filing it records who filed it and certifies nothing for that user.
 */
import { shallowRef, useTemplateRef } from 'vue';
import { Upload } from '@lucide/vue';
import AppButton from '@/Components/Forms/AppButton.vue';
import DateField from '@/Components/Forms/DateField.vue';
import FileDropzone from '@/Components/Forms/FileDropzone.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import TextField from '@/Components/Forms/TextField.vue';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { todayLocalIso } from '@/lib/date';
import { useFocusFirstInvalid, useFocusOnRejection, useZodForm } from '@/lib/forms';
import { formFailureHandlers } from '@/lib/inertia-errors';
import { SCAN_MAX_MB, scanW9Schema, type ScanW9Form } from '../schemas/w9Signing';

const { formUuid } = defineProps<{ formUuid: string }>();

const today = todayLocalIso();

const { form, errors, submit, submitAttempts, touch, setField } = useZodForm<ScanW9Form>({
    initial: { file: [], signed_by_name: '', signed_on: '' },
    schema: scanW9Schema,
});

const submitError = shallowRef<string | null>(null);
const alerts = useTemplateRef<HTMLElement>('alerts');
useFocusOnRejection(
    () => form.processing,
    () => alerts.value,
);
useFocusFirstInvalid(submitAttempts, errors);

const onSubmit = (): void => {
    submitError.value = null;
    submit(() => {
        form.transform((values) => ({
            file: values.file[0],
            signed_by_name: values.signed_by_name,
            signed_on: values.signed_on,
        })).post(`/w9-forms/${formUuid}/signed-copy`, {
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
    <Card>
        <CardHeader>
            <CardTitle>File a signed copy</CardTitle>
            <CardDescription>
                For a form the payee signed on paper. The scan is stored privately and replaces this
                draft as the form in force.
            </CardDescription>
        </CardHeader>
        <CardContent>
            <form
                class="grid gap-5 lg:grid-cols-2"
                novalidate
                :inert="form.processing"
                @submit.prevent="onSubmit"
            >
                <div ref="alerts" class="flex flex-col gap-3 empty:hidden lg:col-span-2">
                    <FormAlert :message="submitError" />
                </div>

                <div class="lg:col-span-2">
                    <FileDropzone
                        label="Scanned form"
                        name="file"
                        required
                        accept=".pdf"
                        :max-size-mb="SCAN_MAX_MB"
                        :hint="`A PDF, up to ${SCAN_MAX_MB} MB.`"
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
                </div>
                <TextField
                    label="Signed by"
                    name="signed_by_name"
                    required
                    maxlength="255"
                    autocomplete="off"
                    :disabled="form.processing"
                    :model-value="form.signed_by_name"
                    :error="errors.signed_by_name"
                    @update:model-value="setField('signed_by_name', $event)"
                    @blur="touch('signed_by_name')"
                />
                <DateField
                    label="Signed on"
                    name="signed_on"
                    required
                    :max="today"
                    :disabled="form.processing"
                    :model-value="form.signed_on === '' ? null : form.signed_on"
                    :error="errors.signed_on"
                    @update:model-value="setField('signed_on', $event ?? '')"
                    @blur="touch('signed_on')"
                />
                <div class="flex justify-end lg:col-span-2">
                    <AppButton type="submit" :loading="form.processing">
                        <Upload class="size-4" aria-hidden="true" />
                        File signed copy
                    </AppButton>
                </div>
            </form>
        </CardContent>
    </Card>
</template>
