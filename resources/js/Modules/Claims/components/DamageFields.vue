<script setup lang="ts">
/** Step 5: what caused the loss, what was damaged and what will be done. */
import { Droplet } from '@lucide/vue';
import MultiSelectField from '@/Components/Forms/MultiSelectField.vue';
import TextareaField from '@/Components/Forms/TextareaField.vue';
import type { Option } from '../definitions';
import { LONG_TEXT_MAX } from '../schemas/claim';
import ClaimSection from './ClaimSection.vue';
import type { ClaimFormApi } from './formApi';

const {
    form,
    causes,
    loading = false,
} = defineProps<{ form: ClaimFormApi; causes: Option[]; loading?: boolean }>();

const TEXTS = [
    ['description_of_loss', 'Description of loss'],
    ['damage_description', 'Damage description'],
    ['scope_of_work', 'Scope of work'],
] as const;
</script>

<template>
    <ClaimSection :icon="Droplet" title="Damage" description="What happened and what it needs.">
        <MultiSelectField
            name="cause_of_loss_uuids"
            label="Causes of loss"
            :model-value="form.data.cause_of_loss_uuids"
            :options="causes"
            :error="form.errorFor('cause_of_loss_uuids')"
            :placeholder="loading ? 'Loading…' : 'Choose the causes'"
            :disabled="form.disabled"
            @update:model-value="(value) => form.setField('cause_of_loss_uuids', value)"
        />
        <TextareaField
            v-for="[field, label] in TEXTS"
            :key="field"
            :name="field"
            :label="label"
            :model-value="form.data[field]"
            :error="form.errorFor(field)"
            :maxlength="LONG_TEXT_MAX"
            :rows="3"
            :disabled="form.disabled"
            @update:model-value="(value) => form.setField(field, value)"
        />
    </ClaimSection>
</template>
