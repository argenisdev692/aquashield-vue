<script setup lang="ts">
/**
 * US address input backed by Google Places Autocomplete (New).
 *
 * The field owns only the street line. Picking a suggestion hands the full
 * `AddressSelection` to the parent; `address_2` is never part of it.
 *
 * Combobox pattern: ArrowUp/Down move the active option, Enter selects it,
 * Escape closes the list. Focus never leaves the input.
 *
 * Two sequence counters drop stale answers: one for suggestion requests, one for
 * the Place Details lookup of a picked suggestion.
 */
import {
    computed,
    onBeforeUnmount,
    onWatcherCleanup,
    shallowRef,
    useId,
    useTemplateRef,
    watch,
} from 'vue';
import { LoaderCircle, MapPin, Search } from '@lucide/vue';
import { cn } from '@/lib/utils';
import {
    AddressOutsideUsError,
    createAutocompleteSessionToken,
    fetchAddressSuggestions,
    PlacesConfigurationError,
    toAddressSelection,
    type AddressSelection,
    type AddressSuggestion,
} from '@/lib/google-maps';
import { Input } from '@/Components/ui/input';
import FieldShell from './FieldShell.vue';

const {
    label,
    name,
    apiKey,
    error = undefined,
    hint = undefined,
    required = false,
    placeholder = 'Start typing a US street address',
    disabled = false,
} = defineProps<{
    label: string;
    name: string;
    /** Browser key from the server page props. Public by design. */
    apiKey: string;
    error?: string;
    hint?: string;
    required?: boolean;
    placeholder?: string;
    disabled?: boolean;
}>();

const model = defineModel<string>({ required: true });
const emit = defineEmits<{ blur: []; addressSelect: [selection: AddressSelection] }>();

const MIN_QUERY_LENGTH = 3;
const DEBOUNCE_MS = 280;

const fieldId = `${name.replace(/[^a-zA-Z0-9_-]/g, '-')}-${useId()}`;
const listboxId = `${fieldId}-listbox`;
const input = useTemplateRef('input');

const suggestions = shallowRef<readonly AddressSuggestion[]>([]);
const open = shallowRef(false);
const loading = shallowRef(false);
const activeIndex = shallowRef(-1);
const suggestionError = shallowRef<string | null>(null);

let requestSequence = 0;
let selectionSequence = 0;
let userEdited = false;
let sessionToken: google.maps.places.AutocompleteSessionToken | null = null;
let lastSelected: string | null = null;
let blurTimer: number | undefined;

const inputElement = (): HTMLInputElement | null =>
    (input.value?.$el as HTMLInputElement | undefined) ?? null;

const hasFocus = (): boolean => document.activeElement === inputElement();

/* Google's own error text is not app copy and never reaches the field. */
const messageFrom = (cause: unknown): string =>
    cause instanceof PlacesConfigurationError || cause instanceof AddressOutsideUsError
        ? cause.message
        : 'Address search is unavailable right now. Type the address manually or try again.';

onBeforeUnmount(() => {
    // A late Google response must not touch an unmounted field.
    requestSequence += 1;
    selectionSequence += 1;
    window.clearTimeout(blurTimer);
});

// A new value invalidates a selection that started for the previous one.
watch(model, () => {
    selectionSequence += 1;
});

watch([() => apiKey, () => disabled, model], () => {
    const query = model.value.trim();
    const sequence = ++requestSequence;

    if (
        disabled ||
        !userEdited ||
        apiKey.trim() === '' ||
        query.length < MIN_QUERY_LENGTH ||
        model.value === lastSelected
    ) {
        suggestions.value = [];
        suggestionError.value = null;
        loading.value = false;
        open.value = false;

        return;
    }

    loading.value = true;
    suggestionError.value = null;

    const timer = window.setTimeout(async () => {
        try {
            sessionToken ??= await createAutocompleteSessionToken(apiKey);
            const results = await fetchAddressSuggestions(apiKey, query, sessionToken);

            if (requestSequence !== sequence) {
                return;
            }

            suggestions.value = results;
            activeIndex.value = -1;
            open.value = hasFocus();
        } catch (cause) {
            if (requestSequence !== sequence) {
                return;
            }

            suggestions.value = [];
            suggestionError.value = messageFrom(cause);
            open.value = hasFocus();
        } finally {
            if (requestSequence === sequence) {
                loading.value = false;
            }
        }
    }, DEBOUNCE_MS);

    onWatcherCleanup(() => window.clearTimeout(timer));
});

const onInput = (value: string | number | null | undefined): void => {
    userEdited = true;
    lastSelected = null;
    selectionSequence += 1;
    activeIndex.value = -1;
    loading.value = false;
    model.value = String(value ?? '');
};

const select = async (suggestion: AddressSuggestion): Promise<void> => {
    const sequence = ++selectionSequence;

    open.value = false;
    activeIndex.value = -1;
    loading.value = true;
    suggestionError.value = null;

    try {
        const selection = await toAddressSelection(suggestion);

        if (selectionSequence !== sequence) {
            return;
        }

        lastSelected = selection.address;
        sessionToken = null;
        model.value = selection.address;
        emit('addressSelect', selection);
    } catch (cause) {
        if (selectionSequence !== sequence) {
            return;
        }

        suggestionError.value = messageFrom(cause);
        open.value = true;
    } finally {
        if (selectionSequence === sequence) {
            loading.value = false;
        }
    }
};

const onKeydown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
        // Dismiss the list, not a surrounding dialog.
        if (open.value) {
            event.preventDefault();
            event.stopPropagation();
        }

        open.value = false;
        activeIndex.value = -1;

        return;
    }

    // Only what is listed can be picked: a search in flight hides the previous answers.
    const count = options.value.length;

    if (!open.value || count === 0) {
        if (event.key === 'ArrowDown' && count > 0) {
            event.preventDefault();
            open.value = true;
        }

        return;
    }

    if (event.key === 'ArrowDown') {
        event.preventDefault();
        activeIndex.value = (activeIndex.value + 1) % count;
    } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        activeIndex.value = (activeIndex.value <= 0 ? count : activeIndex.value) - 1;
    } else if (event.key === 'Enter') {
        const suggestion = options.value[activeIndex.value];

        if (suggestion !== undefined) {
            event.preventDefault();
            void select(suggestion);
        }
    }
};

const onFocus = (): void => {
    window.clearTimeout(blurTimer);

    if (suggestions.value.length > 0 || suggestionError.value !== null) {
        open.value = true;
    }
};

const onBlur = (): void => {
    window.clearTimeout(blurTimer);
    // Let a click on an option land before the panel closes.
    blurTimer = window.setTimeout(() => {
        open.value = false;
        emit('blur');
    }, 120);
};

const queryLongEnough = computed(() => model.value.trim().length >= MIN_QUERY_LENGTH);

const hasPanel = computed(
    () =>
        open.value &&
        (loading.value ||
            suggestionError.value !== null ||
            suggestions.value.length > 0 ||
            queryLongEnough.value),
);

const options = computed(() =>
    loading.value || suggestionError.value !== null ? [] : suggestions.value,
);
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
                ref="input"
                :model-value="model"
                :name="name"
                type="text"
                :placeholder="placeholder"
                :disabled="disabled"
                autocomplete="off"
                role="combobox"
                aria-autocomplete="list"
                :aria-expanded="hasPanel"
                :aria-controls="hasPanel ? listboxId : undefined"
                :aria-activedescendant="
                    open && activeIndex >= 0 ? `${listboxId}-option-${activeIndex}` : undefined
                "
                :aria-invalid="invalid || undefined"
                :aria-required="required || undefined"
                :aria-describedby="describedBy"
                :aria-busy="loading || undefined"
                :class="cn('pr-10', error && 'border-aq-danger')"
                @update:model-value="onInput"
                @keydown="onKeydown"
                @focus="onFocus"
                @blur="onBlur"
            />

            <LoaderCircle
                v-if="loading"
                class="text-surface-500 pointer-events-none absolute inset-y-0 end-3 my-auto size-4 animate-spin motion-reduce:animate-none"
                aria-hidden="true"
            />
            <MapPin
                v-else
                class="text-surface-500 dark:text-surface-300 pointer-events-none absolute inset-y-0 end-3 my-auto size-4"
                aria-hidden="true"
            />

            <div
                v-show="hasPanel"
                class="border-aq-shell-line bg-surface-0 dark:bg-surface-900 absolute inset-x-0 top-full z-50 mt-1.5 overflow-hidden rounded-xl border shadow-lg"
            >
                <!-- Status lines sit outside the listbox, which may hold only options. -->
                <div role="status" class="text-surface-600 dark:text-surface-300 text-sm">
                    <p v-if="loading" class="flex items-center gap-2 px-3 py-2.5">
                        <Search class="size-3.5" aria-hidden="true" />
                        Searching US addresses…
                    </p>
                    <p
                        v-else-if="!suggestionError && suggestions.length === 0 && queryLongEnough"
                        class="px-3 py-2.5"
                    >
                        No US addresses found. Keep typing or enter the address manually.
                    </p>
                    <p v-else-if="!suggestionError && suggestions.length > 0" class="sr-only">
                        {{ suggestions.length }}
                        {{ suggestions.length === 1 ? 'address' : 'addresses' }} available
                    </p>
                </div>

                <p
                    v-if="!loading && suggestionError"
                    role="alert"
                    class="text-aq-danger-strong px-3 py-2.5 text-sm"
                >
                    {{ suggestionError }}
                </p>

                <div :id="listboxId" role="listbox" :aria-label="`${label} suggestions`">
                    <div
                        v-for="(suggestion, index) in options"
                        :id="`${listboxId}-option-${index}`"
                        :key="suggestion.id"
                        role="option"
                        :aria-selected="index === activeIndex"
                        :class="
                            cn(
                                'flex w-full cursor-pointer items-start gap-2.5 px-3 py-2.5 text-left transition-colors duration-150 motion-reduce:transition-none',
                                index === activeIndex
                                    ? 'bg-surface-100 dark:bg-surface-800'
                                    : 'hover:bg-surface-100 dark:hover:bg-surface-800',
                            )
                        "
                        @mousedown.prevent
                        @mouseenter="activeIndex = index"
                        @click="select(suggestion)"
                    >
                        <MapPin class="text-aq-accent mt-0.5 size-4 shrink-0" aria-hidden="true" />
                        <span class="min-w-0">
                            <span
                                class="text-surface-800 dark:text-surface-100 block truncate text-sm font-medium"
                            >
                                {{ suggestion.main_text }}
                            </span>
                            <span
                                v-if="suggestion.secondary_text !== ''"
                                class="text-surface-600 dark:text-surface-300 mt-0.5 block truncate text-xs"
                            >
                                {{ suggestion.secondary_text }}
                            </span>
                        </span>
                    </div>
                </div>

                <div
                    class="border-aq-shell-line text-surface-500 dark:text-surface-300 border-t px-3 py-1.5 text-end text-xs font-medium tracking-wide"
                >
                    Powered by Google
                </div>
            </div>
        </div>
    </FieldShell>
</template>
