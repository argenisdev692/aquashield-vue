<script setup lang="ts">
/**
 * A first or last name. The text is capitalized and filtered as it is typed and
 * tidied on blur; `TextField` keeps the caret where the user is editing.
 * Native attributes (`autocomplete`, `disabled`) fall through to the control.
 */
import { formatPersonNameInput, normalizePersonName, PERSON_NAME_MAX } from '@/lib/names';
import TextField from './TextField.vue';

const {
    label,
    name,
    error = undefined,
    required = false,
    autofocus = false,
} = defineProps<{
    label: string;
    name: string;
    error?: string;
    required?: boolean;
    autofocus?: boolean;
}>();

const model = defineModel<string>({ required: true });
const emit = defineEmits<{ blur: [] }>();

const type = (value: string): void => {
    model.value = formatPersonNameInput(value);
};

const finish = (): void => {
    const tidy = normalizePersonName(model.value);

    if (tidy !== model.value) {
        model.value = tidy;
    }

    emit('blur');
};
</script>

<template>
    <TextField
        :label="label"
        :name="name"
        :error="error"
        :required="required"
        :autofocus="autofocus"
        autocapitalize="words"
        :maxlength="PERSON_NAME_MAX"
        :model-value="model"
        @update:model-value="type"
        @blur="finish"
    />
</template>
