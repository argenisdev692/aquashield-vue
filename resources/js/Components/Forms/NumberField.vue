<script setup lang="ts">
/** Numeric input; `prefix` / `suffix` cover units that are not money. */
import { computed } from 'vue';
import { Input } from '@/Components/ui/input';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/Components/ui/input-group';
import FieldShell from './FieldShell.vue';

defineOptions({ inheritAttrs: false });

const {
    label,
    name,
    error = undefined,
    hint = undefined,
    required = false,
    prefix = undefined,
    suffix = undefined,
} = defineProps<{
    label: string;
    name: string;
    error?: string;
    hint?: string;
    required?: boolean;
    prefix?: string;
    suffix?: string;
}>();

const model = defineModel<number | null>({ required: true });
const emit = defineEmits<{ blur: [] }>();

const text = computed({
    get: () => model.value ?? '',
    set: (value: string | number | null) => {
        const next = value === '' || value === null ? null : Number(value);
        model.value = next === null || Number.isNaN(next) ? null : next;
    },
});
</script>

<template>
    <FieldShell
        v-slot="{ id, describedBy, invalid }"
        :label="label"
        :name="name"
        :error="error"
        :hint="hint"
        :required="required"
    >
        <Input
            v-if="!prefix && !suffix"
            :id="id"
            v-model="text"
            v-bind="$attrs"
            :name="name"
            type="number"
            :aria-invalid="invalid || undefined"
            :aria-describedby="describedBy"
            @blur="emit('blur')"
        />
        <InputGroup v-else class="h-auto">
            <InputGroupAddon v-if="prefix">{{ prefix }}</InputGroupAddon>
            <InputGroupInput
                :id="id"
                v-model="text"
                v-bind="$attrs"
                :name="name"
                type="number"
                :aria-invalid="invalid || undefined"
                :aria-describedby="describedBy"
                @blur="emit('blur')"
            />
            <InputGroupAddon v-if="suffix" align="inline-end">{{ suffix }}</InputGroupAddon>
        </InputGroup>
    </FieldShell>
</template>
