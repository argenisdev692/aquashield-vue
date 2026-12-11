<script setup lang="ts">
/**
 * AquaShield signing its own form on screen: the signer reads the certification,
 * accepts it and draws a signature. The signer is the account, never a typed name.
 * Signing certifies under penalties of perjury and freezes the form, so the
 * button says so.
 */
import { computed, shallowRef, useId, useTemplateRef } from 'vue';
import { PenLine } from '@lucide/vue';
import CheckboxField from '@/Components/Forms/CheckboxField.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import SignatureField from '@/Components/Forms/SignatureField.vue';
import AppButton from '@/Components/Forms/AppButton.vue';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { useFocusFirstInvalid, useFocusOnRejection, useZodForm } from '@/lib/forms';
import { formFailureHandlers } from '@/lib/inertia-errors';
import { signW9Schema, type SignW9Form } from '../schemas/w9Signing';

const { formUuid, certification, signerName } = defineProps<{
    formUuid: string;
    certification: Modules.TaxDocuments.Data.W9CertificationData;
    signerName: string;
}>();

const wordingId = useId();

const { form, errors, submit, submitAttempts, touch, setField } = useZodForm<SignW9Form>({
    initial: {
        signature_image: '',
        certification: false,
        // Which wording this screen showed: the server refuses a different one.
        certification_sha256: certification.sha256,
    },
    schema: signW9Schema,
});

const submitError = shallowRef<string | null>(null);
const alerts = useTemplateRef<HTMLElement>('alerts');
useFocusOnRejection(
    () => form.processing,
    () => alerts.value,
);
useFocusFirstInvalid(submitAttempts, errors);

/* A stale wording has no field of its own: say it where the signer is looking. */
const wordingError = computed(() => errors.value.certification_sha256 ?? null);

const onSubmit = (): void => {
    submitError.value = null;
    submit(() => {
        form.post(`/w9-forms/${formUuid}/sign`, {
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
            <CardTitle>Sign on screen</CardTitle>
            <CardDescription>
                Signing as {{ signerName }}. The signed form is stored and cannot be edited again; a
                correction is a new version.
            </CardDescription>
        </CardHeader>
        <CardContent>
            <form
                class="flex flex-col gap-5"
                novalidate
                :inert="form.processing"
                @submit.prevent="onSubmit"
            >
                <div ref="alerts" class="flex flex-col gap-3 empty:hidden">
                    <FormAlert :message="submitError ?? wordingError" />
                </div>

                <section
                    :aria-labelledby="wordingId"
                    class="border-aq-shell-line bg-surface-50 dark:bg-surface-900 rounded-lg border p-4"
                >
                    <h3
                        :id="wordingId"
                        class="text-surface-900 dark:text-surface-0 text-sm font-semibold"
                    >
                        Certification ({{ certification.revision }})
                    </h3>
                    <!-- Plain text from the server: never rendered as HTML. -->
                    <p
                        class="text-surface-700 dark:text-surface-200 focus-visible:outline-aq-focus mt-2 max-h-64 overflow-y-auto rounded-sm text-sm whitespace-pre-wrap focus-visible:outline-2 focus-visible:outline-offset-2"
                        tabindex="0"
                    >
                        {{ certification.wording }}
                    </p>
                    <p
                        v-if="certification.item2_struck"
                        class="text-aq-warning-strong mt-3 text-sm"
                    >
                        Item 2 is crossed out on the signed form because backup withholding applies.
                    </p>
                </section>

                <CheckboxField
                    label="I have read the certification and I certify, under penalties of perjury, that it is true"
                    name="certification"
                    required
                    :disabled="form.processing"
                    :model-value="form.certification"
                    :error="errors.certification"
                    @update:model-value="setField('certification', $event)"
                    @blur="touch('certification')"
                />

                <SignatureField
                    label="Signature"
                    name="signature_image"
                    required
                    hint="Draw with a mouse, finger or stylus."
                    :disabled="form.processing"
                    :model-value="form.signature_image === '' ? null : form.signature_image"
                    :error="errors.signature_image"
                    @update:model-value="setField('signature_image', $event ?? '')"
                    @blur="touch('signature_image')"
                />

                <div class="flex justify-end">
                    <AppButton type="submit" :loading="form.processing">
                        <PenLine class="size-4" aria-hidden="true" />
                        Sign and certify
                    </AppButton>
                </div>
            </form>
        </CardContent>
    </Card>
</template>
