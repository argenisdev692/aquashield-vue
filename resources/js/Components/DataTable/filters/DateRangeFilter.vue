<script setup lang="ts">
import { computed, useId } from 'vue';
import { Calendar, X } from '@lucide/vue';
import { PRESETS, presetRange, type DatePreset } from '@/lib/crud-filters';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/Components/ui/select';

const {
    label,
    from,
    to,
    presets = true,
    timeZone = undefined,
    disabled = false,
} = defineProps<{
    label: string;
    from: string;
    to: string;
    presets?: boolean;
    /** Timezone used to build calendar presets, e.g. `UTC`. */
    timeZone?: string;
    disabled?: boolean;
}>();

const emit = defineEmits<{ change: [from: string | null, to: string | null] }>();
const groupId = `filter-date-group-${useId()}`;

const activePreset = computed(
    () =>
        PRESETS.find((preset) => {
            if (preset.value === 'all') {
                return false;
            }

            const range = presetRange(preset.value, timeZone);

            return range.from === from && range.to === to;
        })?.value,
);

// A start after the current end would fail the server rule; clearing the other
// bound is the least surprising repair.
const setFrom = (value: string): void => {
    const keepTo = value === '' || to === '' || value <= to;
    emit('change', value || null, keepTo ? to || null : null);
};

const setTo = (value: string): void => {
    const keepFrom = value === '' || from === '' || value >= from;
    emit('change', keepFrom ? from || null : null, value || null);
};

const applyPreset = (preset: DatePreset): void => {
    const range = presetRange(preset, timeZone);
    emit('change', range.from, range.to);
};
</script>

<template>
    <div role="group" :aria-labelledby="groupId" class="flex flex-col gap-1.5">
        <span :id="groupId" class="text-surface-600 dark:text-surface-300 text-xs font-medium">
            {{ label }}
        </span>
        <div class="grid grid-cols-2 gap-2">
            <label class="text-surface-500 dark:text-surface-300 flex flex-col gap-1 text-xs">
                From
                <Input
                    type="date"
                    :model-value="from"
                    :disabled="disabled"
                    :aria-label="`${label} from`"
                    class="dark:bg-surface-900 h-9 w-full py-1.5 text-sm tabular-nums"
                    @update:model-value="setFrom(String($event ?? ''))"
                />
            </label>
            <label class="text-surface-500 dark:text-surface-300 flex flex-col gap-1 text-xs">
                To
                <Input
                    type="date"
                    :model-value="to"
                    :disabled="disabled"
                    :aria-label="`${label} to`"
                    class="dark:bg-surface-900 h-9 w-full py-1.5 text-sm tabular-nums"
                    @update:model-value="setTo(String($event ?? ''))"
                />
            </label>
        </div>

        <Select
            v-if="presets"
            :model-value="activePreset"
            :disabled="disabled"
            @update:model-value="applyPreset($event as DatePreset)"
        >
            <SelectTrigger class="h-9 w-full" :aria-label="`${label} presets`">
                <Calendar
                    class="text-surface-500 dark:text-surface-300 size-3.5"
                    aria-hidden="true"
                />
                <SelectValue placeholder="Presets">
                    {{
                        PRESETS.find((preset) => preset.value === activePreset)?.label ?? 'Presets'
                    }}
                </SelectValue>
            </SelectTrigger>
            <SelectContent>
                <SelectItem v-for="preset in PRESETS" :key="preset.value" :value="preset.value">
                    {{ preset.label }}
                </SelectItem>
            </SelectContent>
        </Select>

        <Button
            v-if="from !== '' || to !== ''"
            size="sm"
            variant="ghost"
            class="text-surface-600 dark:text-surface-300 h-7 self-start px-2 text-xs"
            :disabled="disabled"
            :aria-label="`Clear ${label}`"
            @click="emit('change', null, null)"
        >
            <X class="size-3.5" aria-hidden="true" />
            Clear dates
        </Button>
    </div>
</template>
