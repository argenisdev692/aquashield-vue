<script setup lang="ts">
/**
 * Step 4: policy, status, damage type and dates. Editing also shows the claim
 * number, read-only, and the claim and work dates.
 */
import { computed } from 'vue';
import { FileText } from '@lucide/vue';
import DateField from '@/Components/Forms/DateField.vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import type { Option } from '../definitions';
import { today } from '../schemas/claim';
import ClaimPicker from './ClaimPicker.vue';
import ClaimSection from './ClaimSection.vue';
import type { ClaimFormApi } from './formApi';

const {
    form,
    statuses,
    damageTypes,
    canAssign,
    editing = false,
    claimNumber = undefined,
    statusesLoading = false,
    damageTypesLoading = false,
} = defineProps<{
    form: ClaimFormApi;
    statuses: Option[];
    damageTypes: Option[];
    canAssign: boolean;
    editing?: boolean;
    /** Assigned by the server; shown, never typed or sent. */
    claimNumber?: string;
    statusesLoading?: boolean;
    damageTypesLoading?: boolean;
}>();

const DATES = [
    ['date_of_loss', 'Date of loss'],
    ['claim_date', 'Claim date'],
    ['work_date', 'Work date'],
] as const;

// The server dates a new claim, and work is scheduled later.
const dates = computed(() => (editing ? DATES : DATES.slice(0, 1)));
</script>

<template>
    <ClaimSection
        :icon="FileText"
        title="Claim details"
        description="Policy, status and dates of the loss."
    >
        <div class="grid gap-4 sm:grid-cols-2">
            <TextField
                v-if="claimNumber"
                name="claim_internal_id"
                label="Claim number"
                readonly
                :model-value="claimNumber"
            />
            <TextField
                name="policy_number"
                label="Policy number"
                maxlength="100"
                :model-value="form.data.policy_number"
                :error="form.errorFor('policy_number')"
                :disabled="form.disabled"
                required
                @update:model-value="(value) => form.setField('policy_number', value)"
            />
            <SelectField
                name="claim_status_uuid"
                label="Status"
                :model-value="form.data.claim_status_uuid || null"
                :options="statuses"
                :error="form.errorFor('claim_status_uuid')"
                :placeholder="statusesLoading ? 'Loading…' : 'Choose a status'"
                :disabled="form.disabled"
                required
                @update:model-value="
                    (value) => form.setField('claim_status_uuid', String(value ?? ''))
                "
            />
            <SelectField
                name="type_damage_uuid"
                label="Damage type"
                :model-value="form.data.type_damage_uuid || null"
                :options="damageTypes"
                :error="form.errorFor('type_damage_uuid')"
                :placeholder="damageTypesLoading ? 'Loading…' : 'Choose a damage type'"
                :disabled="form.disabled"
                required
                @update:model-value="
                    (value) => form.setField('type_damage_uuid', String(value ?? ''))
                "
            />
            <DateField
                v-for="[field, label] in dates"
                :key="field"
                :name="field"
                :label="label"
                :model-value="form.data[field] || null"
                :error="form.errorFor(field)"
                :disabled="form.disabled"
                :max="field === 'date_of_loss' ? today() : undefined"
                @update:model-value="(value) => form.setField(field, value ?? '')"
            />
            <ClaimPicker
                v-if="canAssign"
                type="assignees"
                name="user_ref_by_uuid"
                label="Referred by"
                :model-value="form.data.user_ref_by_uuid || null"
                :selected-label="form.data.user_ref_by_label || undefined"
                :error="form.errorFor('user_ref_by_uuid')"
                placeholder="You"
                search-placeholder="Search staff…"
                empty-text="Nobody found."
                :disabled="form.disabled"
                @update:model-value="(uuid) => form.setField('user_ref_by_uuid', uuid ?? '')"
                @pick="(option) => form.setField('user_ref_by_label', option.label)"
            />
        </div>
    </ClaimSection>
</template>
