<script setup lang="ts">
import { Textarea } from '@/Components/ui/textarea';
import FieldShell from './FieldShell.vue';

defineOptions({ inheritAttrs: false });

const {
    label,
    name,
    error = undefined,
    hint = undefined,
    required = false,
    rows = 4,
} = defineProps<{
    label: string;
    name: string;
    error?: string;
    hint?: string;
    required?: boolean;
    rows?: number;
}>();

const model = defineModel<string>({ required: true });
const emit = defineEmits<{ blur: [] }>();
</script>

<template>
    <FieldShell
        v-slot="{ id, describedBy }"
        :label="label"
        :name="name"
        :error="error"
        :hint="hint"
        :required="required"
    >
        <Textarea
            :id="id"
            v-model="model"
            v-bind="$attrs"
            :name="name"
            :rows="rows"
            :aria-invalid="error ? true : undefined"
            :aria-required="required || undefined"
            :aria-describedby="describedBy"
            :class="error ? 'border-aq-danger' : undefined"
            @blur="emit('blur')"
        />
    </FieldShell>
</template>
