<script lang="ts">
type Option = { value: string; label: string };

export type AppointmentOptions = { kinds: Option[]; regions: Option[] };

export interface FixedLead {
    name: string;
    phone: string | null;
    region: string | null;
}
</script>

<script setup lang="ts">
/**
 * The appointment fields. The lead is a picker on a fresh booking and a
 * read-only summary when the dialog was opened from a lead card.
 */
import { computed, shallowRef } from 'vue';
import CheckboxField from '@/Components/Forms/CheckboxField.vue';
import DatePickerField from '@/Components/Forms/DatePickerField.vue';
import NumberField from '@/Components/Forms/NumberField.vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import TimeField from '@/Components/Forms/TimeField.vue';
import { todayIso } from '@/lib/date';
import type { FormErrorMap } from '@/lib/forms';
import { isServiceRegion, regionLabel, regionTimezone } from '@/lib/regions';
import type { LeadOption } from '../composables/useLeadOptions';
import { APPOINTMENT_KINDS, type AppointmentFormValues } from '../schemas/appointment';
import AvailabilityNotice from './AvailabilityNotice.vue';
import LeadPicker from './LeadPicker.vue';

const {
    values,
    errors,
    options,
    disabled = false,
    timezone = undefined,
    fixedLead = null,
} = defineProps<{
    values: AppointmentFormValues;
    /** Field-keyed; a server `starts_at` is already moved onto `time` (`slotErrorOnTime`). */
    errors: FormErrorMap;
    options: AppointmentOptions;
    disabled?: boolean;
    /** Region timezone the server parses the wall-clock time in. */
    timezone?: string;
    fixedLead?: FixedLead | null;
}>();

const emit = defineEmits<{
    change: [patch: Partial<AppointmentFormValues>];
    blur: [key: keyof AppointmentFormValues];
}>();

const update = (patch: Partial<AppointmentFormValues>): void => emit('change', patch);

const pickedLead = shallowRef<LeadOption | null>(null);

/*
 * The server resolves a lead's region before the request region, so show that
 * value instead of a select whose choice would be ignored.
 */
const leadRegion = computed(() => fixedLead?.region ?? pickedLead.value?.region ?? null);
const resolvedRegion = computed(
    () => leadRegion.value ?? (values.region === '' ? null : values.region),
);
const effectiveTimezone = computed(() => regionTimezone(resolvedRegion.value) ?? timezone);
const minDate = computed(() => todayIso(effectiveTimezone.value));

const onLead = (lead: LeadOption | null): void => {
    pickedLead.value = lead;
    update({
        lead_uuid: lead?.uuid ?? '',
        region: isServiceRegion(lead?.region) ? lead.region : '',
    });
};

const updateKind = (value: string | number | null): void =>
    update({ kind: APPOINTMENT_KINDS.find((kind) => kind === value) ?? 'inspection' });

const updateRegion = (value: string | number | null): void => {
    const region = typeof value === 'string' ? value : '';

    update({ region: isServiceRegion(region) ? region : '' });
};
</script>

<template>
    <div class="flex flex-col gap-4">
        <LeadPicker
            v-if="fixedLead === null"
            :value="values.lead_uuid"
            :error="errors.lead_uuid"
            required
            :disabled="disabled"
            hint="Search the lead by name, phone or email."
            @select="onLead"
            @blur="emit('blur', 'lead_uuid')"
        />
        <div
            v-else
            class="border-surface-200 bg-surface-50 dark:border-surface-700 dark:bg-surface-800/40 rounded-lg border px-3 py-2"
        >
            <p class="text-surface-500 dark:text-surface-300 text-xs font-medium">Lead</p>
            <p class="text-surface-900 dark:text-surface-0 mt-0.5 text-sm font-semibold">
                {{ fixedLead.name }}
            </p>
            <p
                v-if="fixedLead.phone !== null"
                class="text-surface-500 dark:text-surface-300 text-xs tabular-nums"
            >
                {{ fixedLead.phone }}
            </p>
        </div>

        <div class="grid gap-4 sm:grid-cols-2">
            <SelectField
                label="Visit kind"
                name="kind"
                :options="options.kinds"
                :model-value="values.kind"
                :error="errors.kind"
                :disabled="disabled"
                @update:model-value="updateKind"
                @blur="emit('blur', 'kind')"
            />

            <TextField
                v-if="leadRegion"
                label="Region"
                name="region_display"
                :model-value="regionLabel(leadRegion)"
                readonly
                :disabled="disabled"
                hint="Derived from the lead's address."
            />
            <SelectField
                v-else
                label="Region"
                name="region"
                placeholder="Use the lead's region"
                :options="options.regions"
                :model-value="values.region || null"
                :error="errors.region"
                :disabled="disabled"
                @update:model-value="updateRegion"
                @blur="emit('blur', 'region')"
            />

            <div class="flex flex-col gap-2">
                <DatePickerField
                    label="Date"
                    name="date"
                    :model-value="values.date || null"
                    :error="errors.date"
                    required
                    :clearable="false"
                    :min="minDate"
                    :disabled="disabled"
                    @update:model-value="update({ date: $event ?? '' })"
                    @blur="emit('blur', 'date')"
                />
                <AvailabilityNotice
                    :date="values.date"
                    :region="resolvedRegion"
                    @pick-date="update({ date: $event })"
                />
            </div>

            <TimeField
                label="Start time"
                name="time"
                :model-value="values.time"
                :error="errors.time"
                :hint="
                    effectiveTimezone === undefined
                        ? 'Read in the appointment region timezone.'
                        : `Read in ${effectiveTimezone}.`
                "
                required
                :disabled="disabled"
                @update:model-value="update({ time: $event })"
                @blur="emit('blur', 'time')"
            />

            <NumberField
                label="Duration"
                name="duration_minutes"
                :model-value="values.duration_minutes"
                :error="errors.duration_minutes"
                :min="15"
                :max="480"
                :step="15"
                suffix="minutes"
                required
                :disabled="disabled"
                hint="The office's travel buffer is applied on top of this window."
                @update:model-value="update({ duration_minutes: $event ?? 15 })"
                @blur="emit('blur', 'duration_minutes')"
            />
        </div>

        <CheckboxField
            label="Emergency — book outside the normal daily cap"
            name="is_emergency"
            :model-value="values.is_emergency"
            :error="errors.is_emergency"
            :disabled="disabled"
            @update:model-value="update({ is_emergency: $event })"
            @blur="emit('blur', 'is_emergency')"
        />

        <TextareaField
            label="Notes"
            name="notes"
            :model-value="values.notes"
            :error="errors.notes"
            :rows="3"
            placeholder="Gate code, pets, access instructions…"
            :disabled="disabled"
            @update:model-value="update({ notes: $event })"
            @blur="emit('blur', 'notes')"
        />
    </div>
</template>
