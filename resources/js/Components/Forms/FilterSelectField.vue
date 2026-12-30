<script setup lang="ts">
/**
 * Searchable single select over a list the caller loads. The options stay in a
 * popover that scrolls by itself, so a long list never stretches the form or
 * the dialog around it. The caller owns the query: it reads `v-model:search`,
 * passes back `options` and says when it is loading or has failed.
 */
import { computed, nextTick, shallowRef, useTemplateRef, watch } from 'vue';
import { ChevronsUpDown, LoaderCircle } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { Command, CommandInput, CommandItem, CommandList } from '@/Components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/Components/ui/popover';
import FieldShell from './FieldShell.vue';
import type { SelectOption } from './types';

const {
    label,
    name,
    options,
    selectedLabel = undefined,
    error = undefined,
    hint = undefined,
    required = false,
    disabled = false,
    loading = false,
    failure = null,
    placeholder = 'Select…',
    searchPlaceholder = 'Search…',
    emptyText = 'No results found.',
    finalFocus = undefined,
} = defineProps<{
    label: string;
    name: string;
    options: readonly SelectOption[];
    /** Names the chosen value once the search no longer lists it. */
    selectedLabel?: string;
    error?: string;
    hint?: string;
    required?: boolean;
    disabled?: boolean;
    loading?: boolean;
    failure?: string | null;
    placeholder?: string;
    searchPlaceholder?: string;
    emptyText?: string;
    /** Where focus goes on close; null keeps the field itself. */
    finalFocus?: () => HTMLElement | null;
}>();

const model = defineModel<string | null>({ required: true });
const search = defineModel<string>('search', { default: '' });
const emit = defineEmits<{ retry: [] }>();

const open = shallowRef(false);
const command = useTemplateRef('command');

watch(open, (isOpen) => {
    if (!isOpen) {
        search.value = '';
    }
});

/* Enter picks the first match, also when it arrives after the keystroke. */
watch(
    () => options,
    () => void nextTick(() => command.value?.highlightFirstItem()),
);

const shownLabel = computed(
    () => options.find((option) => String(option.value) === model.value)?.label ?? selectedLabel,
);

const choose = (value: string): void => {
    model.value = value;
    open.value = false;
};

const onCloseAutoFocus = (event: Event): void => {
    const target = finalFocus?.();

    if (target) {
        event.preventDefault();
        target.focus();
    }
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
                        'border-surface-300 bg-surface-0 text-surface-700 hover:border-surface-400 focus-visible:border-primary focus-visible:outline-primary disabled:bg-surface-200 disabled:text-surface-500 dark:border-surface-700 dark:bg-surface-950 dark:text-surface-0 dark:disabled:bg-surface-700 flex min-h-10 w-full items-center gap-2 rounded-md border px-3 py-2 text-left text-sm transition-colors duration-200 focus-visible:outline-1 focus-visible:outline-offset-2 disabled:cursor-not-allowed motion-reduce:transition-none',
                        error && 'border-aq-danger',
                    )
                "
            >
                <span
                    :class="
                        cn(
                            'min-w-0 flex-1 truncate',
                            !shownLabel && 'text-surface-500 dark:text-surface-300',
                        )
                    "
                >
                    {{ shownLabel ?? placeholder }}
                </span>
                <ChevronsUpDown class="size-4 shrink-0 opacity-60" aria-hidden="true" />
            </PopoverTrigger>

            <PopoverContent
                class="w-(--reka-popover-trigger-width) min-w-64 p-0"
                align="start"
                :aria-label="`${label} options`"
                @close-auto-focus="onCloseAutoFocus"
            >
                <Command ref="command" v-model:search="search">
                    <CommandInput :label="`Search ${label}`" :placeholder="searchPlaceholder" />
                    <p
                        v-if="loading"
                        role="status"
                        class="text-surface-500 dark:text-surface-300 flex items-center gap-2 px-3 py-2 text-xs"
                    >
                        <LoaderCircle
                            class="size-3.5 animate-spin motion-reduce:animate-none"
                            aria-hidden="true"
                        />
                        Searching…
                    </p>
                    <CommandList class="max-h-56">
                        <p
                            v-if="!loading && !failure && options.length === 0"
                            role="status"
                            class="py-6 text-center text-sm"
                        >
                            {{ emptyText }}
                        </p>
                        <CommandItem
                            v-for="option in options"
                            :key="option.value"
                            :value="String(option.value)"
                            :checked="String(option.value) === model"
                            @select="choose(String(option.value))"
                        >
                            <span class="truncate">{{ option.label }}</span>
                        </CommandItem>
                    </CommandList>
                </Command>

                <!-- Outside the command list, which claims Enter. -->
                <div
                    v-if="failure && !loading"
                    role="alert"
                    class="text-aq-danger-strong flex flex-col items-start gap-2 px-3 py-3 text-sm"
                >
                    <p>{{ failure }}</p>
                    <button
                        type="button"
                        class="focus-visible:outline-primary rounded-sm text-xs font-semibold underline underline-offset-2 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                        @click="emit('retry')"
                    >
                        Try again
                    </button>
                </div>
            </PopoverContent>
        </Popover>
    </FieldShell>
</template>
