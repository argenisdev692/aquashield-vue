<script setup lang="ts">
/**
 * The ad copy the approval covers. Saving it is a new script revision, so both
 * approvals are revoked; a published or scheduled campaign returns to draft.
 */
import { computed, shallowRef, watch } from 'vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import AppButton from '@/Components/Forms/AppButton.vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import TagsField from '@/Components/Forms/TagsField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { useUnsavedChangesWarning, useZodForm } from '@/lib/forms';
import { writeFailureHandlers } from '@/lib/inertia-errors';
import { useDirtyReport } from '@/lib/dirty-report';
import { campaignCopySchema } from '@/Modules/Campaigns/schemas/campaignCopy';
import type { CampaignRow } from '@/Modules/Campaigns/types';

const { campaign } = defineProps<{ campaign: CampaignRow }>();
const emit = defineEmits<{ dirtyChange: [dirty: boolean] }>();

const seed = () => ({
    headline: campaign.headline ?? '',
    primary_text: campaign.primaryText ?? '',
    description: campaign.description ?? '',
    call_to_action: campaign.callToAction ?? '',
    hashtags: [...(campaign.hashtags ?? [])],
    lead_form_questions: [...(campaign.leadFormQuestions ?? [])],
});

const { form, errors, submit, submitAttempts, touch, setField } = useZodForm({
    initial: seed(),
    schema: campaignCopySchema,
});
useUnsavedChangesWarning(() => form.isDirty);
useDirtyReport(
    () => form.isDirty,
    (dirty) => emit('dirtyChange', dirty),
);

/* A regenerated script brings new copy; an untouched form must show it. */
watch(
    () => JSON.stringify(seed()),
    () => {
        if (!form.isDirty) {
            form.defaults(seed());
            form.reset();
        }
    },
);

const returnsToDraft = computed(
    () => campaign.status === 'published' || campaign.status === 'scheduled',
);

const confirmOpen = shallowRef(false);
const pending = shallowRef(false);
const failure = shallowRef<string | null>(null);

const save = (): void => {
    pending.value = true;
    failure.value = null;
    const status = campaign.status === 'draft' || returnsToDraft.value ? 'draft' : 'script_review';

    form.transform((data) => ({ ...data, status })).put(`/campaigns/${campaign.uuid}`, {
        preserveScroll: true,
        ...writeFailureHandlers((message) => {
            failure.value = message;
        }, 'The copy could not be saved. Try again.'),
        onSuccess: () => {
            form.defaults();
            confirmOpen.value = false;
        },
        onFinish: () => {
            pending.value = false;
        },
    });
};

const onSubmit = (): void => {
    failure.value = null;
    submit(() => {
        if (campaign.approvedScriptVersion !== null || returnsToDraft.value) {
            confirmOpen.value = true;

            return;
        }

        save();
    });
};
</script>

<template>
    <Card>
        <CardHeader class="gap-1">
            <CardTitle class="text-base">Ad copy</CardTitle>
            <CardDescription>
                Saving a change bumps the script version, revokes both approvals and returns the
                campaign to review.
                <template v-if="returnsToDraft">
                    A published or scheduled campaign returns to draft.
                </template>
            </CardDescription>
        </CardHeader>
        <CardContent>
            <form class="flex flex-col gap-3" novalidate @submit.prevent="onSubmit">
                <FormErrorSummary :errors="errors" :submit-attempts="submitAttempts" />
                <div class="grid gap-3 sm:grid-cols-2">
                    <TextField
                        label="Headline"
                        :name="`copy-headline-${campaign.uuid}`"
                        required
                        maxlength="255"
                        :model-value="form.headline"
                        :error="errors.headline"
                        @update:model-value="setField('headline', $event)"
                        @blur="touch('headline')"
                    />
                    <TextField
                        label="Call to action"
                        :name="`copy-cta-${campaign.uuid}`"
                        hint="The Meta CTA code, e.g. GET_QUOTE."
                        required
                        maxlength="100"
                        :model-value="form.call_to_action"
                        :error="errors.call_to_action"
                        @update:model-value="setField('call_to_action', $event)"
                        @blur="touch('call_to_action')"
                    />
                </div>
                <TextareaField
                    label="Primary text"
                    :name="`copy-primary-${campaign.uuid}`"
                    :rows="4"
                    maxlength="5000"
                    required
                    :model-value="form.primary_text"
                    :error="errors.primary_text"
                    @update:model-value="setField('primary_text', $event)"
                    @blur="touch('primary_text')"
                />
                <TextareaField
                    label="Description"
                    :name="`copy-description-${campaign.uuid}`"
                    :rows="2"
                    maxlength="500"
                    :model-value="form.description"
                    :error="errors.description"
                    @update:model-value="setField('description', $event)"
                    @blur="touch('description')"
                />
                <div class="grid gap-3 sm:grid-cols-2">
                    <TagsField
                        label="Hashtags"
                        :name="`copy-hashtags-${campaign.uuid}`"
                        hint="Up to 20; press Enter or comma to add."
                        :max-tags="20"
                        :model-value="form.hashtags"
                        :error="errors.hashtags"
                        @update:model-value="setField('hashtags', $event)"
                        @blur="touch('hashtags')"
                    />
                    <TagsField
                        label="Lead-form questions"
                        :name="`copy-questions-${campaign.uuid}`"
                        hint="Only used by a lead-form campaign."
                        :max-tags="10"
                        :model-value="form.lead_form_questions"
                        :error="errors.lead_form_questions"
                        @update:model-value="setField('lead_form_questions', $event)"
                        @blur="touch('lead_form_questions')"
                    />
                </div>
                <p
                    v-if="failure !== null && !confirmOpen"
                    role="alert"
                    class="text-aq-danger-strong text-sm font-medium"
                >
                    {{ failure }}
                </p>
                <div class="flex justify-end">
                    <AppButton type="submit" :loading="pending" :disabled="!form.isDirty">
                        Save ad copy
                    </AppButton>
                </div>
            </form>
        </CardContent>

        <CrudDialog
            v-model:open="confirmOpen"
            title="Save copy changes?"
            description="This is a new script revision. Both approvals are revoked and the campaign returns to review."
            confirm-label="Save copy changes"
            :loading="pending"
            :error="failure"
            @confirm="save"
        >
            <p class="text-surface-600 dark:text-surface-300 text-sm">
                The approved script is v{{ campaign.scriptVersion }}.
                {{
                    returnsToDraft
                        ? 'Saving a published or scheduled campaign returns it to draft.'
                        : 'You will need to approve the script and storyboard again.'
                }}
            </p>
        </CrudDialog>
    </Card>
</template>
