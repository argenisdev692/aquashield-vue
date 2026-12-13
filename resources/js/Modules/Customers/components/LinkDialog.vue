<script setup lang="ts">
/**
 * Links a customer and a property, or changes the role on an existing link.
 * Both sides write the same endpoint, so both screens use this one dialog.
 * Mount it with `v-if`: one instance is one attempt.
 */
import { onWatcherCleanup, shallowRef, useId, watch } from 'vue';
import FormDialog from '@/Components/Forms/FormDialog.vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import { useZodForm } from '@/lib/forms';
import { formFailureHandlers } from '@/lib/inertia-errors';
import { useLinkOptions } from '../composables/useLinkOptions';
import { linkSchema, type LinkValues } from '../schemas/property';

const {
    title,
    roles,
    linkUrl,
    defaultRole,
    optionsUrl = '',
    searchLabel = 'Search',
    record = undefined,
} = defineProps<{
    title: string;
    roles: readonly Shared.Application.DTOs.SelectOptionData[];
    /** The endpoint of one link, given the uuid picked on the other side. */
    linkUrl: (uuid: string) => string;
    defaultRole: string;
    optionsUrl?: string;
    searchLabel?: string;
    /** An existing link: only its role changes, so there is nothing to search. */
    record?: { uuid: string; title: string };
}>();

const emit = defineEmits<{ close: [] }>();

const { form, errors, submit, submitAttempts, setField } = useZodForm<LinkValues>({
    initial: { target: record?.uuid ?? '', role: defaultRole },
    schema: linkSchema,
});

const DEBOUNCE_MS = 250;
const search = shallowRef('');
const term = shallowRef('');

watch(search, (next) => {
    const timer = window.setTimeout(() => {
        term.value = next;
    }, DEBOUNCE_MS);

    onWatcherCleanup(() => window.clearTimeout(timer));
});

/* A role change has no search, so it must not ask the server for one. */
const picker = record === undefined ? useLinkOptions(() => optionsUrl, term) : null;

/* A choice that left the list is not a choice any more: it cannot be seen. */
watch(
    () => picker?.options.value,
    (options) => {
        if (options !== undefined && !options.some((option) => option.uuid === form.target)) {
            setField('target', '');
        }
    },
);

const failure = shallowRef<string | null>(null);
const errorId = useId();

const onSubmit = (): void => {
    submit(() => {
        failure.value = null;
        form.transform(({ role }) => ({ role })).put(linkUrl(form.target), {
            preserveScroll: true,
            onSuccess: () => emit('close'),
            ...formFailureHandlers((message) => {
                failure.value = message;
            }),
        });
    });
};
</script>

<template>
    <FormDialog
        :open="true"
        :title="title"
        :description="record?.title"
        :errors="errors"
        :processing="form.processing"
        :submit-attempts="submitAttempts"
        :is-dirty="form.isDirty"
        :guard-dirty="false"
        :submit-label="record ? 'Save role' : 'Link'"
        :failure="failure"
        @update:open="(open) => !open && emit('close')"
        @submit="onSubmit"
    >
        <template v-if="picker">
            <TextField
                v-model="search"
                :label="searchLabel"
                name="search"
                type="search"
                autocomplete="off"
                autofocus
                @keydown.enter.prevent
            />

            <fieldset :aria-describedby="errors.target ? errorId : undefined">
                <legend class="sr-only">Results</legend>
                <p v-if="picker.isError.value" role="alert" class="text-aq-danger-strong text-sm">
                    The search could not be completed. Keep typing to try again.
                </p>
                <p
                    v-else
                    role="status"
                    class="text-surface-600 dark:text-surface-300 text-sm empty:hidden"
                >
                    <template v-if="picker.isPending.value">Searching…</template>
                    <template v-else-if="picker.options.value.length === 0">
                        No matches. Records already linked are not listed.
                    </template>
                </p>
                <ul class="flex max-h-56 flex-col gap-1 overflow-y-auto">
                    <li v-for="option in picker.options.value" :key="option.uuid">
                        <label
                            class="hover:bg-surface-100 dark:hover:bg-surface-800 has-checked:bg-aq-accent/10 flex cursor-pointer items-start gap-3 rounded-lg px-3 py-2 transition-colors duration-150 motion-reduce:transition-none"
                        >
                            <input
                                type="radio"
                                name="target"
                                class="accent-aq-accent mt-1 size-4 shrink-0"
                                :value="option.uuid"
                                :checked="form.target === option.uuid"
                                :aria-invalid="errors.target ? true : undefined"
                                @change="setField('target', option.uuid)"
                            />
                            <span class="min-w-0">
                                <span
                                    class="text-surface-900 dark:text-surface-0 block text-sm font-medium wrap-break-word"
                                >
                                    {{ option.label }}
                                </span>
                                <span
                                    v-if="option.detail"
                                    class="text-surface-600 dark:text-surface-300 block text-xs break-all"
                                >
                                    {{ option.detail }}
                                </span>
                            </span>
                        </label>
                    </li>
                </ul>
                <p
                    v-if="errors.target"
                    :id="errorId"
                    role="alert"
                    class="text-aq-danger-strong mt-1 text-sm"
                >
                    {{ errors.target }}
                </p>
            </fieldset>
        </template>

        <SelectField
            label="Role"
            name="role"
            required
            :options="roles"
            :error="errors.role"
            :model-value="form.role"
            @update:model-value="setField('role', String($event ?? ''))"
        />
    </FormDialog>
</template>
