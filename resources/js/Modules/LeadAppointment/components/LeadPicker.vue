<script setup lang="ts">
/**
 * Searchable lead combobox. The server owns the search; this component owns the
 * open state and the keyboard contract. Focus never leaves the input, and a
 * selection is reported as the option so the form keeps only its uuid.
 */
import {
    computed,
    nextTick,
    onWatcherCleanup,
    shallowRef,
    useId,
    useTemplateRef,
    watch,
} from 'vue';
import { LoaderCircle, Search, X } from '@lucide/vue';
import FieldShell from '@/Components/Forms/FieldShell.vue';
import { Input } from '@/Components/ui/input';
import { cn } from '@/lib/utils';
import { useLeadOptions, type LeadOption } from '../composables/useLeadOptions';

const {
    value,
    label = 'Lead',
    name = 'lead_uuid',
    error = undefined,
    hint = undefined,
    required = false,
    disabled = false,
    placeholder = 'Search by name, phone or email',
} = defineProps<{
    value: string;
    label?: string;
    name?: string;
    error?: string;
    hint?: string;
    required?: boolean;
    disabled?: boolean;
    placeholder?: string;
}>();

const emit = defineEmits<{ select: [lead: LeadOption | null]; blur: [] }>();

const DEBOUNCE_MS = 250;

const fieldId = `${name.replace(/[^a-zA-Z0-9_-]/g, '-')}-${useId()}`;
const listboxId = `${fieldId}-listbox`;
const listbox = useTemplateRef('listbox');

const selected = shallowRef<LeadOption | null>(null);
const search = shallowRef('');
const term = shallowRef('');
const open = shallowRef(false);
const activeIndex = shallowRef(-1);

const visibleSelected = computed(() => (value === '' ? null : selected.value));
const { leads, isPending, isFetching, isError } = useLeadOptions(term, open);

watch(search, (next) => {
    const trimmed = next.trim();
    const timer = window.setTimeout(() => {
        term.value = trimmed;
    }, DEBOUNCE_MS);

    onWatcherCleanup(() => window.clearTimeout(timer));
});

// A new result list invalidates the highlighted position.
watch(leads, () => {
    activeIndex.value = -1;
});

const hasPanel = computed(() => open.value && !disabled);
const options = computed(() => (isPending.value || isError.value ? [] : leads.value));
const optionId = (index: number): string => `${listboxId}-option-${index}`;

const resetSearch = (): void => {
    search.value = '';
    term.value = '';
    activeIndex.value = -1;
};

const close = (): void => {
    open.value = false;
    resetSearch();
};

const select = (lead: LeadOption): void => {
    selected.value = lead;
    emit('select', lead);
    close();
};

const clear = (): void => {
    selected.value = null;
    emit('select', null);
    close();
};

const onInput = (next: string | number | null | undefined): void => {
    search.value = String(next ?? '');
    activeIndex.value = -1;
    open.value = true;

    if (search.value === '' && visibleSelected.value !== null) {
        selected.value = null;
        emit('select', null);
    }
};

const onFocus = (): void => {
    resetSearch();
    open.value = true;
};

const onBlur = (): void => {
    close();
    emit('blur');
};

const highlight = async (index: number): Promise<void> => {
    activeIndex.value = index;
    await nextTick();
    // The list scrolls; the highlighted option must stay visible.
    listbox.value?.querySelector(`#${CSS.escape(optionId(index))}`)?.scrollIntoView?.({
        block: 'nearest',
    });
};

const onKeydown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
        // Dismiss the list, not the surrounding dialog.
        if (open.value) {
            event.preventDefault();
            event.stopPropagation();
        }

        close();

        return;
    }

    const count = options.value.length;

    if (!open.value || count === 0) {
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            open.value = true;
        }

        return;
    }

    if (event.key === 'ArrowDown') {
        event.preventDefault();
        void highlight((activeIndex.value + 1) % count);
    } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        void highlight((activeIndex.value <= 0 ? count : activeIndex.value) - 1);
    } else if (event.key === 'Enter') {
        const lead = options.value[activeIndex.value];

        if (lead !== undefined) {
            event.preventDefault();
            select(lead);
        }
    }
};

const status = computed(() => {
    if (!hasPanel.value || isError.value) {
        return '';
    }

    if (isPending.value) {
        return 'Loading leads…';
    }

    if (leads.value.length === 0) {
        return term.value === ''
            ? 'No leads are available. Create the lead first.'
            : `No leads match “${term.value}”. Check the spelling or create the lead first.`;
    }

    return `${leads.value.length} ${leads.value.length === 1 ? 'lead' : 'leads'} available`;
});

const contactLine = (lead: LeadOption): string =>
    [lead.phone, lead.city, lead.state].filter(Boolean).join(' · ') || 'No contact details';
</script>

<template>
    <FieldShell
        :id="fieldId"
        v-slot="{ id, describedBy, invalid }"
        :label="label"
        :name="name"
        :error="error"
        :hint="hint"
        :required="required"
    >
        <div class="relative">
            <Input
                :id="id"
                :model-value="open ? search : (visibleSelected?.full_name ?? '')"
                :name="name"
                type="text"
                :placeholder="
                    open && search === '' && visibleSelected
                        ? visibleSelected.full_name
                        : placeholder
                "
                :disabled="disabled"
                autocomplete="off"
                role="combobox"
                aria-autocomplete="list"
                :aria-expanded="hasPanel"
                :aria-controls="hasPanel ? listboxId : undefined"
                :aria-activedescendant="
                    hasPanel && activeIndex >= 0 ? optionId(activeIndex) : undefined
                "
                :aria-invalid="invalid || undefined"
                :aria-required="required || undefined"
                :aria-describedby="describedBy"
                :aria-busy="isFetching || undefined"
                :class="cn('pe-16', error && 'border-aq-danger')"
                @update:model-value="onInput"
                @keydown="onKeydown"
                @focus="onFocus"
                @click="open = true"
                @blur="onBlur"
            />

            <div class="pointer-events-none absolute inset-y-0 end-2 flex items-center">
                <LoaderCircle
                    v-if="isFetching"
                    class="text-surface-500 size-4 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                />
                <Search
                    v-else
                    class="text-surface-500 dark:text-surface-300 size-4"
                    aria-hidden="true"
                />
            </div>

            <button
                v-if="visibleSelected && !disabled"
                type="button"
                aria-label="Clear selected lead"
                class="text-surface-500 hover:text-surface-800 focus-visible:outline-aq-focus dark:hover:text-surface-0 absolute inset-y-1.5 end-8 flex size-7 items-center justify-center rounded-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none"
                @mousedown.prevent
                @click="clear"
            >
                <X class="size-4" aria-hidden="true" />
            </button>

            <!-- `mousedown.prevent` keeps focus in the input while an option is clicked. -->
            <div
                v-show="hasPanel"
                class="border-aq-shell-line bg-surface-0 dark:bg-surface-900 absolute inset-x-0 top-full z-50 mt-1.5 overflow-hidden rounded-xl border shadow-lg"
                @mousedown.prevent
            >
                <p
                    v-if="hasPanel && isError"
                    role="alert"
                    class="text-aq-danger-strong px-3 py-2.5 text-sm"
                >
                    Leads could not be loaded. Keep typing or try again.
                </p>
                <!-- Status sits outside the listbox, which may hold only options. -->
                <p
                    role="status"
                    :class="
                        options.length > 0
                            ? 'sr-only'
                            : 'text-surface-600 dark:text-surface-300 px-3 py-2.5 text-sm empty:p-0'
                    "
                >
                    {{ status }}
                </p>
                <div
                    :id="listboxId"
                    ref="listbox"
                    role="listbox"
                    aria-label="Lead suggestions"
                    :class="options.length > 0 ? 'max-h-64 overflow-y-auto py-1' : undefined"
                >
                    <div
                        v-for="(lead, index) in options"
                        :id="optionId(index)"
                        :key="lead.uuid"
                        role="option"
                        :aria-selected="index === activeIndex"
                        :class="
                            cn(
                                'flex w-full cursor-pointer flex-col gap-0.5 px-3 py-2 text-left transition-colors duration-150 motion-reduce:transition-none',
                                index === activeIndex
                                    ? 'bg-surface-100 dark:bg-surface-800'
                                    : 'hover:bg-surface-100 dark:hover:bg-surface-800',
                            )
                        "
                        @mouseenter="activeIndex = index"
                        @click="select(lead)"
                    >
                        <span
                            class="text-surface-800 dark:text-surface-100 truncate text-sm font-medium"
                        >
                            {{ lead.full_name }}
                        </span>
                        <span class="text-surface-500 dark:text-surface-300 truncate text-xs">
                            {{ contactLine(lead) }}
                        </span>
                    </div>
                </div>
            </div>
        </div>
    </FieldShell>
</template>
