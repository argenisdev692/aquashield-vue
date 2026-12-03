<script setup lang="ts">
/**
 * Searchable `string[]` select. A large catalogue (the permission list is ~505
 * names) previews a bounded slice until the user types.
 */
import { computed, shallowRef, watch } from 'vue';
import { ChevronsUpDown, X } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { OPTION_PREVIEW_LIMIT, previewOptions } from '@/lib/options';
import { Command, CommandInput, CommandItem, CommandList } from '@/Components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/Components/ui/popover';
import FieldShell from './FieldShell.vue';
import type { SelectOption } from './types';

const {
    label,
    name,
    options,
    error = undefined,
    hint = undefined,
    required = false,
    disabled = false,
    placeholder = 'Select…',
    searchPlaceholder = 'Search…',
    emptyText = 'No results found.',
    maxVisibleChips = 3,
    clearable = true,
} = defineProps<{
    label: string;
    name: string;
    options: readonly SelectOption[];
    error?: string;
    hint?: string;
    required?: boolean;
    disabled?: boolean;
    placeholder?: string;
    searchPlaceholder?: string;
    emptyText?: string;
    maxVisibleChips?: number;
    clearable?: boolean;
}>();

const model = defineModel<string[]>({ required: true });
const emit = defineEmits<{ blur: [] }>();

const open = shallowRef(false);
const search = shallowRef('');

watch(open, (isOpen) => {
    if (!isOpen) {
        search.value = '';
        emit('blur');
    }
});

const selected = computed(() => new Set(model.value));
const labels = computed(
    () => new Map(options.map((option) => [String(option.value), option.label])),
);
const labelFor = (value: string): string => labels.value.get(value) ?? value;

const preview = computed(() => {
    const query = search.value.trim().toLowerCase();
    const matches =
        query === ''
            ? options
            : options.filter((option) =>
                  `${option.label} ${option.value}`.toLowerCase().includes(query),
              );

    return previewOptions(matches, model.value, search.value);
});

const toggle = (value: string): void => {
    model.value = selected.value.has(value)
        ? model.value.filter((entry) => entry !== value)
        : [...model.value, value];
};

const hasSelection = computed(() => model.value.length > 0);
const showClear = computed(() => clearable && hasSelection.value && !disabled);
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
                    type="button"
                    role="combobox"
                    :data-field="name"
                    :disabled="disabled"
                    :aria-invalid="invalid || undefined"
                    :aria-describedby="describedBy"
                    :class="
                        cn(
                            'border-surface-300 bg-surface-0 text-surface-700 hover:border-surface-400 focus-visible:border-primary focus-visible:outline-primary disabled:bg-surface-200 disabled:text-surface-500 dark:border-surface-700 dark:bg-surface-950 dark:text-surface-0 dark:disabled:bg-surface-700 flex min-h-10 w-full items-center gap-2 rounded-md border px-3 py-2 text-left text-sm transition-colors duration-200 focus-visible:outline-1 focus-visible:outline-offset-2 disabled:cursor-not-allowed',
                            error && 'border-aq-danger',
                            showClear ? 'pr-14' : 'pr-9',
                        )
                    "
                >
                    <span class="flex min-w-0 flex-1 flex-wrap items-center gap-1">
                        <span
                            v-if="!hasSelection"
                            class="text-surface-500 dark:text-surface-300 truncate"
                        >
                            {{ placeholder }}
                        </span>
                        <span
                            v-for="value in model.slice(0, maxVisibleChips)"
                            :key="value"
                            class="bg-aq-elevated text-aq-ink-soft inline-flex max-w-full items-center rounded-full px-2 py-0.5 text-xs font-medium"
                        >
                            <span class="truncate">{{ labelFor(value) }}</span>
                        </span>
                        <span
                            v-if="model.length > maxVisibleChips"
                            class="bg-surface-100 text-surface-600 dark:bg-surface-800 dark:text-surface-300 rounded-full px-2 py-0.5 text-xs"
                        >
                            +{{ model.length - maxVisibleChips }}
                        </span>
                    </span>
                    <ChevronsUpDown class="size-4 shrink-0 opacity-60" aria-hidden="true" />
                </PopoverTrigger>

                <PopoverContent
                    class="w-(--reka-popover-trigger-width) min-w-64 p-0"
                    align="start"
                    :aria-label="`${label} options`"
                >
                    <Command v-model:search="search">
                        <CommandInput :label="`Search ${label}`" :placeholder="searchPlaceholder" />
                        <CommandList>
                            <p
                                v-if="preview.options.length === 0"
                                role="status"
                                class="py-6 text-center text-sm"
                            >
                                {{ emptyText }}
                            </p>
                            <CommandItem
                                v-for="option in preview.options"
                                :key="option.value"
                                :value="String(option.value)"
                                :disabled="option.disabled"
                                :checked="selected.has(String(option.value))"
                                @select="toggle(String(option.value))"
                            >
                                <span class="truncate">{{ option.label }}</span>
                            </CommandItem>
                            <p
                                v-if="preview.truncated"
                                class="text-surface-500 dark:text-surface-300 px-3 py-2 text-center text-xs"
                            >
                                Showing {{ OPTION_PREVIEW_LIMIT }} of {{ options.length }}. Type to
                                search them all.
                            </p>
                        </CommandList>
                    </Command>
                </PopoverContent>
            </Popover>

            <button
                v-if="showClear"
                type="button"
                :aria-label="`Clear ${label}`"
                class="text-surface-500 hover:text-surface-700 focus-visible:outline-aq-accent dark:text-surface-300 dark:hover:text-surface-0 absolute top-1/2 right-8 flex size-6 -translate-y-1/2 items-center justify-center rounded-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
                @click="model = []"
            >
                <X class="size-4" aria-hidden="true" />
            </button>
        </div>
    </FieldShell>
</template>
