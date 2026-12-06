<script setup lang="ts">
/**
 * The day fields shared by Create and Edit: close a day or open an extra one.
 * The window is only required when the day is open.
 */
import DatePickerField from '@/Components/Forms/DatePickerField.vue';
import SwitchField from '@/Components/Forms/SwitchField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import TimeField from '@/Components/Forms/TimeField.vue';
import type { FormErrorMap } from '@/lib/forms';
import type { AvailabilityExceptionFormValues } from '@/Modules/LeadAppointment/schemas/availability';

const {
    values,
    errors,
    disabled = false,
    source = null,
    minDate = undefined,
} = defineProps<{
    values: AvailabilityExceptionFormValues;
    errors: FormErrorMap;
    disabled?: boolean;
    /** ISO `YYYY-MM-DD`: the earliest day a new closure may use. */
    minDate?: string;
    /** `holiday` came from the federal sync; editing makes it a manual override. */
    source?: string | null;
}>();

const emit = defineEmits<{
    change: [patch: Partial<AvailabilityExceptionFormValues>];
    blur: [key: keyof AvailabilityExceptionFormValues];
}>();
</script>

<template>
    <div class="flex flex-col gap-4">
        <p
            v-if="source === 'holiday'"
            role="status"
            class="border-aq-warning/40 bg-aq-warning/5 text-surface-700 dark:text-surface-200 rounded-lg border px-3 py-2 text-sm"
        >
            This day was created by the federal holiday sync. Editing it creates a durable manual
            override that future syncs will preserve.
        </p>

        <DatePickerField
            label="Day"
            name="date"
            hint="One row per date. A second active row for the same day is refused by the server."
            required
            :clearable="false"
            :min="minDate"
            :disabled="disabled"
            :model-value="values.date || null"
            :error="errors.date"
            @update:model-value="emit('change', { date: $event ?? '' })"
            @blur="emit('blur', 'date')"
        />
        <SwitchField
            label="The crew can work this day"
            name="is_available"
            description="Off closes the day even when the weekly hours say it is open."
            :disabled="disabled"
            :model-value="values.is_available"
            :error="errors.is_available"
            @update:model-value="emit('change', { is_available: $event })"
            @blur="emit('blur', 'is_available')"
        />
        <div v-if="values.is_available" class="grid gap-4 sm:grid-cols-2">
            <TimeField
                label="From"
                name="start_time"
                required
                :disabled="disabled"
                :model-value="values.start_time"
                :error="errors.start_time"
                @update:model-value="emit('change', { start_time: $event })"
                @blur="emit('blur', 'start_time')"
            />
            <TimeField
                label="To"
                name="end_time"
                required
                :disabled="disabled"
                :model-value="values.end_time"
                :error="errors.end_time"
                @update:model-value="emit('change', { end_time: $event })"
                @blur="emit('blur', 'end_time')"
            />
        </div>
        <TextField
            label="Reason"
            name="reason"
            hint="Shown on the calendar and in the operator's day notice."
            placeholder="Crew training, holiday shutdown, storm day…"
            maxlength="255"
            :disabled="disabled"
            :model-value="values.reason"
            :error="errors.reason"
            @update:model-value="emit('change', { reason: $event })"
            @blur="emit('blur', 'reason')"
        />
    </div>
</template>
