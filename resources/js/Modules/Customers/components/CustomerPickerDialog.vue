<script setup lang="ts">
/**
 * Search the customers and choose one. It writes nothing: the caller decides
 * what the choice means. Mount it with `v-if`, so one instance is one attempt.
 */
import { computed, shallowRef, useId, watch } from 'vue';
import { refDebounced } from '@vueuse/core';
import FormDialog from '@/Components/Forms/FormDialog.vue';
import TextField from '@/Components/Forms/TextField.vue';
import { useCustomerOptions } from '../composables/useCustomerOptions';
import type { CustomerOption } from '../signers';

const {
    title,
    description = undefined,
    submitLabel = 'Choose',
    excluded = [],
    processing = false,
    failure = null,
} = defineProps<{
    title: string;
    description?: string;
    submitLabel?: string;
    /** Customers already on the property: they are not offered again. */
    excluded?: readonly string[];
    processing?: boolean;
    failure?: string | null;
}>();

const emit = defineEmits<{ pick: [option: CustomerOption]; close: [] }>();

const DEBOUNCE_MS = 250;
const search = shallowRef('');
const term = refDebounced(search, DEBOUNCE_MS);

const { options, isSearching, isError } = useCustomerOptions(term);
const offered = computed(() => {
    const taken = new Set(excluded);
    const free: CustomerOption[] = [];

    for (const option of options.value) {
        if (!taken.has(String(option.value))) {
            free.push(option);
        }
    }

    return free;
});

const chosen = shallowRef('');
const submitAttempts = shallowRef(0);
const missing = shallowRef<string | undefined>();
const errorId = useId();

/* A choice that left the list is not a choice any more: it cannot be seen. */
watch(offered, (list) => {
    if (!list.some((option) => String(option.value) === chosen.value)) {
        chosen.value = '';
    }
});

const choose = (uuid: string): void => {
    chosen.value = uuid;
    missing.value = undefined;
};

const onSubmit = (): void => {
    submitAttempts.value += 1;
    const option = offered.value.find((candidate) => String(candidate.value) === chosen.value);

    if (option === undefined) {
        missing.value = 'Choose a customer from the list.';

        return;
    }

    emit('pick', option);
};
</script>

<template>
    <FormDialog
        :open="true"
        :title="title"
        :description="description"
        :errors="{ target: missing }"
        :processing="processing"
        :submit-attempts="submitAttempts"
        :guard-dirty="false"
        :submit-label="submitLabel"
        :failure="failure"
        @update:open="(open) => !open && emit('close')"
        @submit="onSubmit"
    >
        <TextField
            v-model="search"
            label="Search customers"
            name="search"
            type="search"
            autocomplete="off"
            autofocus
            @keydown.enter.prevent
        />

        <fieldset :aria-describedby="missing ? errorId : undefined">
            <legend class="sr-only">Results</legend>
            <p v-if="isError" role="alert" class="text-aq-danger-strong text-sm">
                The search could not be completed. Keep typing to try again.
            </p>
            <p v-else role="status" class="text-surface-600 dark:text-surface-300 min-h-5 text-sm">
                <template v-if="isSearching">Searching…</template>
                <template v-else-if="offered.length === 0">
                    No customers found. Add them first from the Customers screen.
                </template>
            </p>
            <ul
                class="flex max-h-56 flex-col gap-1 overflow-y-auto"
                :aria-busy="isSearching || undefined"
            >
                <li v-for="option in offered" :key="option.value">
                    <label
                        class="hover:bg-surface-100 dark:hover:bg-surface-800 has-checked:bg-aq-accent/10 flex cursor-pointer items-start gap-3 rounded-lg px-3 py-2 transition-colors duration-150 motion-reduce:transition-none"
                    >
                        <input
                            type="radio"
                            name="target"
                            class="accent-aq-accent mt-1 size-4 shrink-0"
                            :value="option.value"
                            :checked="chosen === option.value"
                            :aria-invalid="missing ? true : undefined"
                            @change="choose(String(option.value))"
                        />
                        <span
                            class="text-surface-900 dark:text-surface-0 min-w-0 text-sm font-medium wrap-break-word"
                        >
                            {{ option.label }}
                        </span>
                    </label>
                </li>
            </ul>
            <p v-if="missing" :id="errorId" role="alert" class="text-aq-danger-strong mt-1 text-sm">
                {{ missing }}
            </p>
        </fieldset>
    </FormDialog>
</template>
