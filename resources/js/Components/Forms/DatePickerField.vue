<script setup lang="ts">
/**
 * A calendar-popover date whose wire value is ISO `YYYY-MM-DD`. It never holds a
 * JavaScript `Date`, so a day cannot shift across the UTC boundary.
 */
import { computed, shallowRef, watch } from 'vue';
import { parseDate } from '@internationalized/date';
import { Calendar as CalendarIcon, X } from '@lucide/vue';
import { Calendar } from '@/Components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/Components/ui/popover';
import { formatIsoDate, isIsoDate } from '@/lib/date';
import { cn } from '@/lib/utils';
import FieldShell from './FieldShell.vue';

const {
    label,
    name,
    error = undefined,
    hint = undefined,
    required = false,
    disabled = false,
    placeholder = 'Pick a date',
    clearable = true,
    locale = 'en-US',
    min = undefined,
    max = undefined,
    yearRange = undefined,
} = defineProps<{
    label: string;
    name: string;
    error?: string;
    hint?: string;
    required?: boolean;
    disabled?: boolean;
    placeholder?: string;
    clearable?: boolean;
    locale?: string;
    /** ISO `YYYY-MM-DD`. */
    min?: string;
    /** ISO `YYYY-MM-DD`. */
    max?: string;
    /** Month and year selects in the caption, e.g. `[1900, 2026]`. */
    yearRange?: [number, number];
}>();

const model = defineModel<string | null>({ required: true });
const emit = defineEmits<{ blur: [] }>();

const open = shallowRef(false);

const toCalendarDate = (value: string | null | undefined) =>
    value && isIsoDate(value) ? parseDate(value) : undefined;

const selected = computed(() => toCalendarDate(model.value));
const display = computed(() => formatIsoDate(model.value, locale));
const canClear = computed(() => clearable && !!model.value && !disabled);

watch(open, (isOpen) => {
    if (!isOpen) {
        emit('blur');
    }
});

const select = (value: { toString: () => string } | undefined): void => {
    model.value = value?.toString() ?? null;
    open.value = false;
};

const clear = (): void => {
    model.value = null;
    emit('blur');
};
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
        <div class="relative">
            <Popover v-model:open="open">
                <PopoverTrigger
                    :id="id"
                    :name="name"
                    :data-field="name"
                    :disabled="disabled"
                    :aria-invalid="invalid || undefined"
                    :aria-describedby="describedBy"
                    :class="
                        cn(
                            'border-surface-300 bg-surface-0 hover:border-surface-400 focus-visible:border-primary focus-visible:outline-primary disabled:bg-surface-200 disabled:text-surface-500 dark:border-surface-700 dark:bg-surface-950 dark:text-surface-0 dark:disabled:bg-surface-700 flex min-h-10 w-full items-center gap-2 rounded-md border px-3 py-2 text-left text-sm transition-colors duration-200 focus-visible:outline-1 focus-visible:outline-offset-2 disabled:cursor-not-allowed',
                            !model && 'text-surface-500 dark:text-surface-300',
                            error && 'border-aq-danger',
                            canClear && 'pr-9',
                        )
                    "
                >
                    <CalendarIcon class="size-4 shrink-0 opacity-60" aria-hidden="true" />
                    <span class="flex-1 truncate">{{ display || placeholder }}</span>
                </PopoverTrigger>
                <PopoverContent class="w-auto p-0" align="start" :aria-label="label">
                    <Calendar
                        :model-value="selected"
                        :min-value="toCalendarDate(min)"
                        :max-value="toCalendarDate(max)"
                        :locale="locale"
                        :year-range="yearRange"
                        :label="label"
                        @update:model-value="select"
                    />
                </PopoverContent>
            </Popover>
            <button
                v-if="canClear"
                type="button"
                aria-label="Clear date"
                class="text-surface-500 hover:text-surface-700 focus-visible:outline-aq-accent dark:text-surface-300 dark:hover:text-surface-0 absolute top-1/2 right-2 flex size-6 -translate-y-1/2 items-center justify-center rounded-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
                @click="clear"
            >
                <X class="size-4" aria-hidden="true" />
            </button>
        </div>
    </FieldShell>
</template>
