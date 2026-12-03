<script setup lang="ts">
/**
 * Searchable checklist for a long single select or a multi select. The model is
 * always a list; a single select holds at most one entry.
 */
import { computed, shallowRef, useId } from 'vue';
import { cn } from '@/lib/utils';
import { OPTION_PREVIEW_LIMIT, previewOptions } from '@/lib/options';
import { Command, CommandInput, CommandItem, CommandList } from '@/Components/ui/command';

const {
    label,
    options,
    multiple = false,
    placeholder = undefined,
    disabled = false,
} = defineProps<{
    label: string;
    options: readonly { value: string; label: string }[];
    multiple?: boolean;
    /** Label of the "no restriction" row. */
    placeholder?: string;
    disabled?: boolean;
}>();

const model = defineModel<string[]>({ required: true });
const search = shallowRef('');
const id = useId();

const allLabel = computed(() => placeholder ?? (multiple ? 'Any' : 'All'));
const selected = computed(() => new Set(model.value));

const preview = computed(() => {
    const query = search.value.trim().toLowerCase();
    const matches =
        query === ''
            ? options
            : options.filter((option) => option.label.toLowerCase().includes(query));

    return previewOptions(matches, model.value, search.value);
});

const choose = (value: string): void => {
    if (!multiple) {
        model.value = [value];
    } else if (selected.value.has(value)) {
        model.value = model.value.filter((entry) => entry !== value);
    } else {
        model.value = [...model.value, value];
    }
};
</script>

<template>
    <div class="flex flex-col gap-1.5">
        <span :id="id" class="text-surface-600 dark:text-surface-300 text-xs font-medium">
            {{ label }}
        </span>

        <Command
            v-model:search="search"
            :aria-labelledby="id"
            :class="
                cn(
                    'border-surface-200 dark:border-surface-700 h-auto w-full rounded-lg border',
                    disabled && 'pointer-events-none opacity-60',
                )
            "
        >
            <CommandInput
                :auto-focus="false"
                :placeholder="`Search ${label.toLowerCase()}…`"
                :label="`Search ${label}`"
                :disabled="disabled"
            />
            <CommandList class="max-h-40">
                <CommandItem value="__all__" :checked="model.length === 0" @select="model = []">
                    {{ allLabel }}
                </CommandItem>
                <p v-if="preview.options.length === 0" role="status" class="px-2 py-3 text-sm">
                    No matches.
                </p>
                <CommandItem
                    v-for="option in preview.options"
                    :key="option.value"
                    :value="option.value"
                    :checked="selected.has(option.value)"
                    @select="choose(option.value)"
                >
                    {{ option.label }}
                </CommandItem>
                <p
                    v-if="preview.truncated"
                    class="text-surface-500 dark:text-surface-300 px-2 py-1.5 text-xs"
                >
                    Showing {{ OPTION_PREVIEW_LIMIT }} of {{ options.length }}. Search to narrow.
                </p>
            </CommandList>
        </Command>

        <button
            v-if="model.length > 0"
            type="button"
            :disabled="disabled"
            class="text-surface-500 hover:text-surface-800 dark:text-surface-300 dark:hover:text-surface-100 self-start text-xs font-medium transition-colors duration-150 motion-reduce:transition-none"
            @click="model = []"
        >
            Clear {{ label.toLowerCase() }}
        </button>
    </div>
</template>
