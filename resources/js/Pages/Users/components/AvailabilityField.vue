<script setup lang="ts">
/** A text field with the debounced uniqueness signal; it never owns the request. */
import { computed, useId } from 'vue';
import { CircleCheck, CircleX, LoaderCircle } from '@lucide/vue';
import TextField from '@/Components/Forms/TextField.vue';
import { cn } from '@/lib/utils';
import type { FieldAvailability } from '@/Modules/Users/composables/useUserAvailability';

const {
    availability,
    error = undefined,
    hint = undefined,
    required = false,
    type = 'text',
} = defineProps<{
    label: string;
    name: string;
    type?: 'text' | 'email';
    availability: FieldAvailability;
    error?: string;
    hint?: string;
    required?: boolean;
}>();

defineOptions({ inheritAttrs: false });

const model = defineModel<string>({ required: true });
const emit = defineEmits<{ blur: [] }>();

const messageId = useId();
const visible = computed(() => error === undefined && availability.state !== 'idle');
</script>

<template>
    <div class="flex flex-col">
        <TextField
            v-model="model"
            v-bind="$attrs"
            :label="label"
            :name="name"
            :type="type"
            :error="error"
            :hint="hint"
            :required="required"
            autocapitalize="none"
            :described-by="visible ? messageId : undefined"
            @blur="emit('blur')"
        />
        <!-- Always mounted so a change of text is announced. -->
        <p :id="messageId" aria-live="polite">
            <span
                v-if="visible"
                :class="
                    cn(
                        'mt-1.5 flex items-center gap-1.5 text-xs font-medium',
                        availability.state === 'available' && 'text-aq-success-strong',
                        availability.state === 'checking' &&
                            'text-surface-600 dark:text-surface-300',
                        (availability.state === 'unavailable' || availability.state === 'error') &&
                            'text-aq-danger-strong',
                    )
                "
            >
                <LoaderCircle
                    v-if="availability.state === 'checking'"
                    class="size-3.5 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                />
                <CircleCheck
                    v-else-if="availability.state === 'available'"
                    class="size-3.5"
                    aria-hidden="true"
                />
                <CircleX v-else class="size-3.5" aria-hidden="true" />
                {{ availability.message }}
            </span>
        </p>
    </div>
</template>
