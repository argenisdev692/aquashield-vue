<script setup lang="ts">
/** Password input with an explicit show/hide toggle. */
import { shallowRef } from 'vue';
import { Eye, EyeOff } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { Input } from '@/Components/ui/input';
import { vAutofocus } from '@/lib/autofocus';
import FieldShell from './FieldShell.vue';

defineOptions({ inheritAttrs: false });

const {
    label,
    name,
    error = undefined,
    hint = undefined,
    required = false,
    autofocus = false,
    autocomplete = 'current-password',
    disabled = false,
} = defineProps<{
    label: string;
    name: string;
    error?: string;
    hint?: string;
    required?: boolean;
    autofocus?: boolean;
    autocomplete?: string;
    disabled?: boolean;
}>();

const model = defineModel<string>({ required: true });
const emit = defineEmits<{ blur: [] }>();
const masked = shallowRef(true);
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
        <div class="relative">
            <Input
                :id="id"
                v-autofocus="autofocus"
                v-model="model"
                v-bind="$attrs"
                :name="name"
                :type="masked ? 'password' : 'text'"
                :autocomplete="autocomplete"
                :disabled="disabled"
                :aria-invalid="error ? true : undefined"
                :aria-required="required || undefined"
                :aria-describedby="describedBy"
                :class="
                    cn(
                        'pr-10 text-base lg:text-sm',
                        error && 'border-aq-danger placeholder:text-aq-danger-strong',
                    )
                "
                @blur="emit('blur')"
            />
            <button
                type="button"
                class="text-surface-500 hover:text-surface-700 focus-visible:text-surface-700 focus-visible:outline-aq-focus dark:text-surface-300 dark:hover:text-surface-200 dark:focus-visible:text-surface-200 absolute inset-y-0 end-0 flex items-center rounded-e-md px-3 transition-colors duration-150 focus-visible:outline-2 focus-visible:-outline-offset-2 disabled:pointer-events-none disabled:opacity-50 motion-reduce:transition-none"
                :disabled="disabled"
                :aria-label="masked ? 'Show password' : 'Hide password'"
                :aria-pressed="!masked"
                @click="masked = !masked"
            >
                <Eye v-if="masked" class="size-4" aria-hidden="true" />
                <EyeOff v-else class="size-4" aria-hidden="true" />
            </button>
        </div>
    </FieldShell>
</template>
