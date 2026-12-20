<script setup lang="ts">
/**
 * The table's search box. It is its own component so a keystroke re-renders the
 * input and not the rows: the draft is state only this box reads.
 */
import { computed, useId } from 'vue';
import { Search, X } from '@lucide/vue';
import { Input } from '@/Components/ui/input';
import { SEARCH_MIN_LENGTH, useTableSearch } from './useTableSearch';

const { search, placeholder } = defineProps<{ search: string; placeholder: string }>();
const emit = defineEmits<{ commit: [search: string] }>();

const draft = useTableSearch(
    () => search,
    (value) => emit('commit', value),
);
const id = useId();

/* The button goes with the text it cleared, so focus is handed to the box first. */
const clear = (): void => {
    document.getElementById(id)?.focus();
    draft.value = '';
};

const tooShort = computed(
    () => draft.value.trim().length > 0 && draft.value.trim().length < SEARCH_MIN_LENGTH,
);
</script>

<template>
    <div class="relative w-full sm:max-w-xs">
        <Search
            class="text-surface-400 pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            aria-hidden="true"
        />
        <label :for="id" class="sr-only">{{ placeholder }}</label>
        <!-- Never disabled: a visit would blur the input mid-word. -->
        <Input
            :id="id"
            :model-value="draft"
            :placeholder="placeholder"
            class="dark:bg-surface-900 h-9 pr-9 pl-9"
            @update:model-value="draft = String($event ?? '')"
        />
        <button
            v-if="draft !== ''"
            type="button"
            aria-label="Clear search"
            class="text-surface-500 hover:bg-surface-100 hover:text-surface-800 dark:hover:bg-surface-800 dark:hover:text-surface-100 absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center rounded-md transition-colors duration-150 motion-reduce:transition-none"
            @click="clear"
        >
            <X class="size-3.5" aria-hidden="true" />
        </button>
    </div>

    <!-- Always mounted: a live region added with its text is often not read. -->
    <span
        aria-live="polite"
        :class="[
            'text-surface-500 dark:text-surface-300 text-xs font-medium',
            !tooShort && 'sr-only',
        ]"
    >
        {{ tooShort ? `Type at least ${SEARCH_MIN_LENGTH} characters` : '' }}
    </span>
</template>
