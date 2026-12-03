<script setup lang="ts">
/** A calendar date whose wire value is ISO `YYYY-MM-DD`, never a Date. */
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

const model = defineModel<string | null>({ required: true });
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
            :model-value="model ?? ''"
            @update:model-value="model = $event ? String($event) : null"
            v-bind="$attrs"
            :name="name"
            type="date"
            :aria-invalid="invalid || undefined"
            :aria-required="required || undefined"
            :aria-describedby="describedBy"
            :class="error ? 'border-aq-danger' : undefined"
            @blur="emit('blur')"
        />
    </FieldShell>
</template>
