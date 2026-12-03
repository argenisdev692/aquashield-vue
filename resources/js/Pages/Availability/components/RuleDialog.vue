<script setup lang="ts">
/** Add or edit one weekly window. Mount it only while open. */
import { computed, shallowRef } from 'vue';
import CheckboxField from '@/Components/Forms/CheckboxField.vue';
import FormDialog from '@/Components/Forms/FormDialog.vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import TimeField from '@/Components/Forms/TimeField.vue';
import { NO_SERVER_ERROR, serverErrorFrom, useZodForm } from '@/lib/forms';
import { useAvailabilityMutations } from '@/Modules/LeadAppointment/composables/useAvailabilityMutations';
import {
    availabilityRuleSchema,
    DAY_OPTIONS,
} from '@/Modules/LeadAppointment/schemas/availability';

const { rule = null } = defineProps<{
    rule?: Modules.LeadAppointment.Application.Dtos.AvailabilityRuleData | null;
}>();
const emit = defineEmits<{ close: []; saved: [] }>();

const { saveRule, isSaving } = useAvailabilityMutations();
const server = shallowRef(NO_SERVER_ERROR);

type Day = (typeof DAY_OPTIONS)[number]['value'];

/* Monday for a new window, or for a stored day we cannot map. */
const dayValue = (value: unknown): Day =>
    DAY_OPTIONS.find((option) => option.value === String(value))?.value ?? '1';

const { form, errors, submit, submitAttempts, touch, setField } = useZodForm({
    initial: {
        day_of_week: dayValue(rule?.day_of_week ?? 1),
        start_time: rule?.start_time ?? '08:00',
        end_time: rule?.end_time ?? '17:00',
        is_available: rule?.is_available ?? true,
    },
    schema: availabilityRuleSchema,
});

const mergedErrors = computed(() => ({ ...errors.value, ...server.value.fieldErrors }));

const send = async (): Promise<void> => {
    try {
        await saveRule(rule?.uuid ?? null, {
            day_of_week: form.day_of_week,
            start_time: form.start_time,
            end_time: form.end_time,
            is_available: form.is_available,
        });
    } catch (cause) {
        server.value = serverErrorFrom(cause, 'The weekly window could not be saved. Try again.');

        return;
    }

    emit('saved');
    emit('close');
};

const onSubmit = (): void => {
    if (!isSaving.value) {
        server.value = NO_SERVER_ERROR;
        submit(() => void send());
    }
};
</script>

<template>
    <FormDialog
        :open="true"
        :title="rule === null ? 'Add a weekly window' : `${rule.day_label} window`"
        description="Weekly windows apply to every date with no exception. A date closure always wins."
        :errors="mergedErrors"
        :processing="isSaving"
        :is-dirty="form.isDirty"
        :submit-attempts="submitAttempts"
        :submit-label="rule === null ? 'Add window' : 'Save window'"
        @update:open="(next) => !next && emit('close')"
        @submit="onSubmit"
    >
        <p
            v-if="server.serverError !== null"
            role="alert"
            class="border-aq-danger/40 bg-aq-danger/5 text-aq-danger-strong rounded-lg border px-3 py-2 text-sm"
        >
            {{ server.serverError }}
        </p>
        <SelectField
            label="Weekday"
            name="day_of_week"
            required
            :options="DAY_OPTIONS"
            :disabled="isSaving"
            :model-value="form.day_of_week"
            :error="mergedErrors.day_of_week"
            @update:model-value="setField('day_of_week', dayValue($event))"
            @blur="touch('day_of_week')"
        />
        <CheckboxField
            label="This weekday is open"
            name="is_available"
            hint="Uncheck to keep the weekday closed. The stored window is preserved."
            :disabled="isSaving"
            :model-value="form.is_available"
            @update:model-value="setField('is_available', $event)"
            @blur="touch('is_available')"
        />
        <div class="grid gap-4 sm:grid-cols-2">
            <TimeField
                label="From"
                name="start_time"
                required
                :disabled="isSaving"
                :model-value="form.start_time"
                :error="mergedErrors.start_time"
                @update:model-value="setField('start_time', $event)"
                @blur="touch('start_time')"
            />
            <TimeField
                label="To"
                name="end_time"
                required
                :disabled="isSaving"
                :model-value="form.end_time"
                :error="mergedErrors.end_time"
                @update:model-value="setField('end_time', $event)"
                @blur="touch('end_time')"
            />
        </div>
    </FormDialog>
</template>
