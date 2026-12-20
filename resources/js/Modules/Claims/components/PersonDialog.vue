<script setup lang="ts">
/**
 * Choose an existing customer or type a new one for a place on the claim. It
 * writes nothing: a new person is kept in the claim draft and registered by the
 * server together with the claim. Mount it only while choosing.
 */
import { computed, shallowRef } from 'vue';
import FormDialog from '@/Components/Forms/FormDialog.vue';
import PersonNameField from '@/Components/Forms/PersonNameField.vue';
import PhoneField from '@/Components/Forms/PhoneField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import { useZodForm } from '@/lib/forms';
import type { Option } from '../definitions';
import { newPersonSchema, type NewPerson, type PersonChoice } from '../schemas/claim';
import ChoiceToggle from './ChoiceToggle.vue';
import ClaimPicker from './ClaimPicker.vue';

const BLANK: NewPerson = { first_name: '', last_name: '', email: '', cell_phone: '' };
const MISSING = 'Choose a customer from the list.';

type Mode = 'existing' | 'new';

const {
    title,
    current,
    excluded,
    allowNew = true,
} = defineProps<{
    title: string;
    /** The person in this place now. */
    current: PersonChoice | null;
    /** Customers already in another place: they are not offered again. */
    excluded: readonly string[];
    /** An update can only pick existing customers. */
    allowNew?: boolean;
}>();

const emit = defineEmits<{ pick: [person: PersonChoice]; close: [] }>();

const mode = shallowRef<Mode>(current?.draft === null || !allowNew ? 'existing' : 'new');
const chosen = shallowRef<Option | null>(
    current !== null && current.draft === null
        ? { value: current.uuid, label: current.label }
        : null,
);
const attempts = shallowRef(0);
const missing = shallowRef(false);

const { form, errors, submit, submitAttempts, touch, setField } = useZodForm<NewPerson>({
    initial: { ...(current?.draft ?? BLANK) },
    schema: newPersonSchema,
});

const shownErrors = computed(() => {
    if (mode.value === 'new') {
        return errors.value;
    }

    return missing.value ? { customer: MISSING } : {};
});

const pick = (option: Option): void => {
    missing.value = false;
    chosen.value = option;
};

const onSubmit = (): void => {
    if (mode.value === 'new') {
        submit(() => {
            const draft = newPersonSchema.parse(form.data());
            emit('pick', { uuid: '', draft, label: `${draft.first_name} ${draft.last_name}` });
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
        :title="title"
        :description="
            mode === 'new'
                ? 'A new customer is saved together with the claim.'
                : 'Search your customers by name.'
        "
        :errors="shownErrors"
        :submit-attempts="mode === 'new' ? submitAttempts : attempts"
        :guard-dirty="false"
        :submit-label="mode === 'new' ? 'Add customer' : 'Choose'"
        @submit="onSubmit"
        @update:open="(open) => !open && emit('close')"
    >
        <ChoiceToggle
            v-if="allowNew"
            v-model="mode"
            label="Customer source"
            :options="[
                { value: 'existing', label: 'Existing customer' },
                { value: 'new', label: 'New customer' },
            ]"
        />

        <ClaimPicker
            v-if="mode === 'existing'"
            type="customers"
            name="customer"
            label="Customer"
            :model-value="chosen?.value ?? null"
            :selected-label="chosen?.label"
            :excluded="excluded"
            :error="missing ? MISSING : undefined"
            placeholder="Choose a customer"
            search-placeholder="Search customers…"
            empty-text="No customers found."
            required
            @pick="pick"
        />
        <template v-else>
            <div class="grid gap-3 sm:grid-cols-2">
                <PersonNameField
                    name="first_name"
                    label="First name"
                    :model-value="form.first_name"
                    :error="errors.first_name"
                    required
                    @blur="touch('first_name')"
                    @update:model-value="setField('first_name', $event)"
                />
                <PersonNameField
                    name="last_name"
                    label="Last name"
                    :model-value="form.last_name"
                    :error="errors.last_name"
                    required
                    @blur="touch('last_name')"
                    @update:model-value="setField('last_name', $event)"
                />
            </div>
            <TextField
                name="email"
                label="Email address"
                type="email"
                autocapitalize="none"
                :model-value="form.email"
                :error="errors.email"
                required
                @blur="touch('email')"
                @update:model-value="setField('email', $event)"
            />
            <PhoneField
                name="cell_phone"
                label="Mobile phone"
                country="US"
                :model-value="form.cell_phone"
                :error="errors.cell_phone"
                required
                @blur="touch('cell_phone')"
                @update:model-value="setField('cell_phone', $event)"
            />
        </template>
    </FormDialog>
</template>
