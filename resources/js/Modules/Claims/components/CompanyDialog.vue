<script setup lang="ts">
/**
 * One dialog for the three companies of a claim: pick a listed one, or type one
 * that is not listed. A new company is registered by the server together with
 * the claim, and a name that already exists is reused. Mount it only while
 * choosing.
 */
import { computed, shallowRef } from 'vue';
import FormDialog from '@/Components/Forms/FormDialog.vue';
import PhoneField from '@/Components/Forms/PhoneField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import { useZodForm } from '@/lib/forms';
import type { CompanyKind, Option } from '../definitions';
import { newCompanySchema, type CompanyChoice, type NewCompany } from '../schemas/claim';
import ChoiceToggle from './ChoiceToggle.vue';
import ClaimPicker from './ClaimPicker.vue';

const BLANK: NewCompany = { name: '', phone: '', email: '', website: '', address: '' };
const MISSING = 'Choose a company from the list.';

type Mode = 'existing' | 'new';

const { kind, current } = defineProps<{
    kind: CompanyKind;
    current: CompanyChoice | null;
}>();

const emit = defineEmits<{ pick: [company: CompanyChoice]; close: [] }>();

const mode = shallowRef<Mode>(current === null || current.draft === null ? 'existing' : 'new');
const chosen = shallowRef<Option | null>(
    current !== null && current.draft === null
        ? { value: current.uuid, label: current.label }
        : null,
);
const attempts = shallowRef(0);
const missing = shallowRef(false);

const { form, errors, submit, submitAttempts, touch, setField } = useZodForm<NewCompany>({
    initial: { ...(current?.draft ?? BLANK) },
    schema: newCompanySchema,
});

const shownErrors = computed(() => {
    if (mode.value === 'new') {
        return errors.value;
    }

    return missing.value ? { company: MISSING } : {};
});

const pick = (option: Option): void => {
    missing.value = false;
    chosen.value = option;
};

const onSubmit = (): void => {
    if (mode.value === 'new') {
        submit(() => {
            const draft = newCompanySchema.parse(form.data());
            emit('pick', { uuid: '', draft, label: draft.name });
        });

        return;
    }

    attempts.value += 1;

    if (chosen.value === null) {
        missing.value = true;

        return;
    }

    emit('pick', { uuid: chosen.value.value, draft: null, label: chosen.value.label });
};
</script>

<template>
    <FormDialog
        :open="true"
        :title="kind.label"
        :description="
            mode === 'new'
                ? 'The company is added to the list when the claim is saved.'
                : `Search the listed ${kind.label.toLowerCase()}, or add one that is missing.`
        "
        :errors="shownErrors"
        :submit-attempts="mode === 'new' ? submitAttempts : attempts"
        :guard-dirty="false"
        :submit-label="mode === 'new' ? 'Add company' : 'Choose'"
        @submit="onSubmit"
        @update:open="(open) => !open && emit('close')"
    >
        <ChoiceToggle
            v-model="mode"
            label="Company source"
            :options="[
                { value: 'existing', label: 'Listed company' },
                { value: 'new', label: 'Not listed' },
            ]"
        />

        <ClaimPicker
            v-if="mode === 'existing'"
            :type="kind.options"
            name="company"
            :label="kind.label"
            :model-value="chosen?.value ?? null"
            :selected-label="chosen?.label"
            :error="missing ? MISSING : undefined"
            placeholder="Choose a company"
            search-placeholder="Search companies…"
            empty-text="Not listed. Switch to “Not listed” to add it."
            required
            @pick="pick"
        />
        <template v-else>
            <TextField
                name="name"
                label="Company name"
                maxlength="255"
                :model-value="form.name"
                :error="errors.name"
                required
                @blur="touch('name')"
                @update:model-value="setField('name', $event)"
            />
            <div class="grid gap-3 sm:grid-cols-2">
                <PhoneField
                    name="phone"
                    label="Phone"
                    country="US"
                    :model-value="form.phone"
                    :error="errors.phone"
                    @blur="touch('phone')"
                    @update:model-value="setField('phone', $event)"
                />
                <TextField
                    name="email"
                    label="Email"
                    type="email"
                    autocapitalize="none"
                    :model-value="form.email"
                    :error="errors.email"
                    @blur="touch('email')"
                    @update:model-value="setField('email', $event)"
                />
            </div>
            <TextField
                name="website"
                label="Website"
                type="url"
                placeholder="https://"
                autocapitalize="none"
                maxlength="255"
                :model-value="form.website"
                :error="errors.website"
                @blur="touch('website')"
                @update:model-value="setField('website', $event)"
            />
            <TextField
                name="address"
                label="Address"
                maxlength="1000"
                :model-value="form.address"
                :error="errors.address"
                @blur="touch('address')"
                @update:model-value="setField('address', $event)"
            />
        </template>
    </FormDialog>
</template>
