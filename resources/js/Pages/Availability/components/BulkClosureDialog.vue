<script setup lang="ts">
/**
 * Close a range of days in one write. The server refuses the whole range when
 * any date already has an active exception. Mount it only while open.
 */
import { computed, shallowRef } from 'vue';
import DateField from '@/Components/Forms/DateField.vue';
import FormDialog from '@/Components/Forms/FormDialog.vue';
import TextField from '@/Components/Forms/TextField.vue';
import { NO_SERVER_ERROR, serverErrorFrom, useZodForm } from '@/lib/forms';
import { useAvailabilityMutations } from '@/Modules/LeadAppointment/composables/useAvailabilityMutations';
import { bulkClosureSchema } from '@/Modules/LeadAppointment/schemas/availability';

const { maxDays } = defineProps<{ maxDays: number }>();
const emit = defineEmits<{ close: []; created: [] }>();

const { closeRange, isClosing } = useAvailabilityMutations();
const server = shallowRef(NO_SERVER_ERROR);

const { form, errors, submit, submitAttempts, touch, setField } = useZodForm({
    initial: { from: '', to: '', reason: '' },
    schema: bulkClosureSchema,
});

const mergedErrors = computed(() => ({ ...errors.value, ...server.value.fieldErrors }));

const send = async (): Promise<void> => {
    try {
        await closeRange({ from: form.from, to: form.to, reason: form.reason });
    } catch (cause) {
        server.value = serverErrorFrom(cause, 'The closure could not be created. Try again.');

        return;
    }

    emit('created');
    emit('close');
};

const onSubmit = (): void => {
    if (!isClosing.value) {
        server.value = NO_SERVER_ERROR;
        submit(() => void send());
    }
};
</script>

<template>
    <FormDialog
        :open="true"
        title="Close a range of days"
        :description="`Every date in the range becomes unavailable. If any date already has an active exception, the whole range is refused and nothing is overwritten. The range is limited to ${maxDays} days.`"
        :errors="mergedErrors"
        :processing="isClosing"
        :is-dirty="form.isDirty"
        :submit-attempts="submitAttempts"
        submit-label="Close days"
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
        <DateField
            label="First closed day"
            name="from"
            required
            :disabled="isClosing"
            :model-value="form.from || null"
            :error="mergedErrors.from"
            @update:model-value="setField('from', $event ?? '')"
            @blur="touch('from')"
        />
        <DateField
            label="Last closed day"
            name="to"
            required
            :disabled="isClosing"
            :model-value="form.to || null"
            :error="mergedErrors.to"
            @update:model-value="setField('to', $event ?? '')"
            @blur="touch('to')"
        />
        <TextField
            label="Reason"
            name="reason"
            placeholder="Crew vacation, hurricane, office move…"
            maxlength="255"
            :disabled="isClosing"
            :model-value="form.reason"
            :error="mergedErrors.reason"
            @update:model-value="setField('reason', $event)"
            @blur="touch('reason')"
        />
    </FormDialog>
</template>
