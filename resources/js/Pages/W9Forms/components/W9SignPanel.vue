<script setup lang="ts">
/**
 * AquaShield signing its own form on screen: the signer reads the certification,
 * accepts it and draws a signature. The signer is the account, never a typed name.
 * Signing certifies under penalties of perjury and freezes the form, so the
 * button says so.
 */
import { computed, shallowRef, useId, useTemplateRef, watch } from 'vue';
import { PenLine } from '@lucide/vue';
import CheckboxField from '@/Components/Forms/CheckboxField.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import PasswordField from '@/Components/Forms/PasswordField.vue';
import SignatureField from '@/Components/Forms/SignatureField.vue';
import AppButton from '@/Components/Forms/AppButton.vue';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { useFocusFirstInvalid, useFocusOnRejection, useZodForm } from '@/lib/forms';
import { formFailureHandlers } from '@/lib/inertia-errors';
import { signW9Schema, type SignW9Form } from '@/Modules/TaxDocuments/schemas/w9Signing';

const { formUuid, certification, signerName, fingerprint } = defineProps<{
    formUuid: string;
    certification: Modules.TaxDocuments.Data.W9CertificationData;
    signerName: string;
    /** Fingerprint of the draft on screen: the server refuses a draft edited since. */
    fingerprint: string;
}>();

const wordingId = useId();

const { form, errors, submit, submitAttempts, touch, setField, clearError } =
    useZodForm<SignW9Form>({
        initial: {
            signature_image: '',
            certification: false,
            // Which wording this screen showed: the server refuses a different one.
            certification_sha256: certification.sha256,
            draft_fingerprint: fingerprint,
            current_password: '',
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

/*
 * A stale wording, a draft edited since, a form no longer a draft and a form that
 * cannot be printed have no field of their own: say it where the signer is looking.
 */
const staleError = computed(
    () =>
        errors.value.certification_sha256 ??
        errors.value.draft_fingerprint ??
        errors.value.status ??
        null,
);

/*
 * A refusal reloads the page with the draft and the wording as they are now, and the
 * panel keeps what was typed. What is on screen is then something the signer has not
 * accepted: take its fingerprint and wording, and ask for the acceptance again. The
 * signature and the password stay. Written straight to the form, so the refusal that
 * explains the change is not cleared before it is read.
 */
watch(
    () => [fingerprint, certification.sha256] as const,
    ([nextFingerprint, nextWording]) => {
        Object.assign(form, {
            draft_fingerprint: nextFingerprint,
            certification_sha256: nextWording,
            certification: false,
        });
    },
);

const onSubmit = (): void => {
    submitError.value = null;
    submit(() => {
        form.post(`/w9-forms/${formUuid}/sign`, {
            preserveScroll: true,
            preserveState: 'errors' as const,
            // A refused password is not left in memory for the next attempt.
            onError: () => form.reset('current_password'),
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
                    <FormAlert :message="submitError ?? staleError" />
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
                        class="text-surface-700 dark:text-surface-200 focus-visible:outline-aq-focus mt-2 max-h-64 overflow-y-auto rounded-sm text-sm whitespace-pre-wrap transition-shadow duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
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

                <PasswordField
                    v-model="form.current_password"
                    label="Your password"
                    name="current_password"
                    required
                    hint="Signing is made under penalties of perjury, so confirm it is you."
                    :disabled="form.processing"
                    :error="errors.current_password"
                    @update:model-value="clearError('current_password')"
                    @blur="touch('current_password')"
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
