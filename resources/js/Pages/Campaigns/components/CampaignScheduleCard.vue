<script setup lang="ts">
/**
 * Deferred publishing is still publishing, so it is confirmed. The copy is sent
 * unchanged, or the handler would treat the save as a script revision.
 */
import { computed, shallowRef } from 'vue';
import { router } from '@inertiajs/vue3';
import { CalendarClock } from '@lucide/vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import AppButton from '@/Components/Forms/AppButton.vue';
import DateTimeField from '@/Components/Forms/DateTimeField.vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { formatDateTime } from '@/lib/date';
import { useUnsavedChangesWarning, useZodForm } from '@/lib/forms';
import { writeFailureHandlers } from '@/lib/inertia-errors';
import { useDirtyReport } from '@/lib/dirty-report';
import {
    campaignCopyPayload,
    campaignScheduleSchema,
    toDateTimeLocal,
    toUtcIso,
} from '@/Modules/Campaigns/schemas/schedule';
import type { CampaignRow } from '@/Modules/Campaigns/types';

const { campaign, canSchedule, canCancel } = defineProps<{
    campaign: CampaignRow;
    canSchedule: boolean;
    canCancel: boolean;
}>();

const emit = defineEmits<{ dirtyChange: [dirty: boolean] }>();

const { form, errors, submit, submitAttempts, touch, setField } = useZodForm({
    initial: { scheduled_at: toDateTimeLocal(campaign.scheduledAt) },
    schema: campaignScheduleSchema,
});
useUnsavedChangesWarning(() => form.isDirty);
useDirtyReport(
    () => form.isDirty,
    (dirty) => emit('dirtyChange', dirty),
);

const min = toDateTimeLocal(new Date(Date.now() + 60_000).toISOString());
const isScheduled = computed(() => campaign.status === 'scheduled');
const copyReady = computed(
    () =>
        campaign.headline !== null &&
        campaign.primaryText !== null &&
        campaign.callToAction !== null,
);

const pending = shallowRef(false);
const failure = shallowRef<string | null>(null);
const confirmSchedule = shallowRef(false);
const confirmCancel = shallowRef(false);

const options = (close: () => void) => {
    pending.value = true;
    failure.value = null;

    return {
        preserveScroll: true,
        ...writeFailureHandlers((message) => {
            failure.value = message;
        }, 'The schedule could not be saved. Try again.'),
        onSuccess: () => {
            form.defaults();
            close();
        },
        onFinish: () => {
            pending.value = false;
        },
    };
};

const saveSchedule = (): void => {
    const scheduledAt = toUtcIso(form.scheduled_at);

    if (scheduledAt === null) {
        failure.value = 'Choose a future date and time.';

        return;
    }

    form.transform(() => ({
        ...campaignCopyPayload(campaign),
        status: 'scheduled',
        scheduled_at: scheduledAt,
    })).put(
        `/campaigns/${campaign.uuid}`,
        options(() => (confirmSchedule.value = false)),
    );
};

const cancelSchedule = (): void => {
    router.put(
        `/campaigns/${campaign.uuid}`,
        { ...campaignCopyPayload(campaign), status: 'draft' },
        options(() => (confirmCancel.value = false)),
    );
};

const onSubmit = (): void => {
    failure.value = null;
    submit(() => {
        confirmSchedule.value = true;
    });
};

const askCancel = (): void => {
    failure.value = null;
    confirmCancel.value = true;
};
</script>

<template>
    <Card>
        <CardHeader class="gap-1">
            <CardTitle class="flex items-center gap-2 text-base">
                <CalendarClock class="text-aq-accent size-4" aria-hidden="true" />
                Schedule
            </CardTitle>
            <CardDescription>
                {{
                    isScheduled
                        ? `Scheduled for ${formatDateTime(campaign.scheduledAt)}. The due-publisher will publish it automatically.`
                        : 'Pick a future local time. The due-publisher publishes the approved revision without another click.'
                }}
            </CardDescription>
        </CardHeader>
        <CardContent class="flex flex-col gap-3">
            <form
                v-if="canSchedule"
                class="flex flex-col gap-3"
                novalidate
                @submit.prevent="onSubmit"
            >
                <FormErrorSummary :errors="errors" :submit-attempts="submitAttempts" />
                <DateTimeField
                    label="Publish at"
                    :name="`schedule-${campaign.uuid}`"
                    hint="Local time. Converted to UTC when saved."
                    :min="min"
                    required
                    :disabled="pending || !copyReady"
                    :model-value="form.scheduled_at"
                    :error="errors.scheduled_at"
                    @update:model-value="setField('scheduled_at', $event)"
                    @blur="touch('scheduled_at')"
                />
                <p v-if="!copyReady" role="alert" class="text-aq-danger-strong text-sm font-medium">
                    Complete the ad copy above before scheduling.
                </p>
                <div class="flex flex-wrap justify-end gap-2">
                    <Button v-if="canCancel" variant="ghost" :disabled="pending" @click="askCancel">
                        Cancel schedule
                    </Button>
                    <AppButton
                        type="submit"
                        :loading="pending"
                        :disabled="!copyReady || (isScheduled && !form.isDirty)"
                    >
                        {{ isScheduled ? 'Update schedule' : 'Schedule campaign' }}
                    </AppButton>
                </div>
            </form>
            <div v-else class="flex flex-wrap items-center justify-between gap-3">
                <p class="text-surface-600 dark:text-surface-300 text-sm">
                    Scheduled for {{ formatDateTime(campaign.scheduledAt) }}.
                </p>
                <Button v-if="canCancel" variant="outline" :disabled="pending" @click="askCancel">
                    Cancel schedule
                </Button>
            </div>
            <p
                v-if="failure !== null && !confirmSchedule && !confirmCancel"
                role="alert"
                class="text-aq-danger-strong text-sm font-medium"
            >
                {{ failure }}
            </p>
        </CardContent>

        <CrudDialog
            v-model:open="confirmSchedule"
            :title="isScheduled ? 'Update the schedule?' : 'Schedule this campaign?'"
            description="The due-publisher will publish the current revision at the selected time without another human click."
            :confirm-label="isScheduled ? 'Update schedule' : 'Schedule campaign'"
            :loading="pending"
            :error="failure"
            @confirm="saveSchedule"
        >
            <p class="text-surface-600 dark:text-surface-300 text-sm">
                Publishes {{ formatDateTime(toUtcIso(form.scheduled_at)) }}. The schedule uses the
                current approved copy; editing the copy afterwards returns the campaign to review.
            </p>
        </CrudDialog>

        <CrudDialog
            v-model:open="confirmCancel"
            title="Cancel the schedule?"
            description="The campaign returns to draft and will not be published automatically."
            confirm-label="Cancel schedule"
            cancel-label="Keep schedule"
            confirm-variant="destructive"
            :loading="pending"
            :error="failure"
            @confirm="cancelSchedule"
        >
            <p class="text-surface-600 dark:text-surface-300 text-sm">
                The approved copy is kept; you can schedule it again at any time.
            </p>
        </CrudDialog>
    </Card>
</template>
