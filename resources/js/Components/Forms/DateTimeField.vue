<script setup lang="ts">
/** Local wall-clock date and time; the page converts to UTC at submit. */
import { Input } from '@/Components/ui/input';
import FieldShell from './FieldShell.vue';

defineOptions({ inheritAttrs: false });

const {
    label,
    name,
    error = undefined,
    hint = undefined,
    required = false,
} = defineProps<{
    label: string;
    name: string;
    error?: string;
    hint?: string;
    required?: boolean;
}>();

const model = defineModel<string>({ required: true });
const emit = defineEmits<{ blur: [] }>();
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
            :id="id"
            v-model="model"
            v-bind="$attrs"
            :name="name"
            type="datetime-local"
            :aria-invalid="invalid || undefined"
            :aria-required="required || undefined"
            :aria-describedby="describedBy"
            :class="error ? 'border-aq-danger' : undefined"
            @blur="emit('blur')"
        />
    </FieldShell>
</template>
