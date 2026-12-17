<script setup lang="ts">
/**
 * Choose the customer for one place on a property, or add that person on the
 * spot. It writes nothing to the property: the caller decides what the choice
 * means. Mount it with `v-if`, so one instance is one attempt. Two views in one
 * dialog, never a dialog on a dialog; a bottom sheet on a phone.
 */
import { computed, defineAsyncComponent, h, shallowRef } from 'vue';
import { usePage } from '@inertiajs/vue3';
import { refDebounced } from '@vueuse/core';
import { UserPlus } from '@lucide/vue';
import FilterSelectField from '@/Components/Forms/FilterSelectField.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import FormDialog from '@/Components/Forms/FormDialog.vue';
import PersonNameField from '@/Components/Forms/PersonNameField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import { Button } from '@/Components/ui/button';
import { Skeleton } from '@/Components/ui/skeleton';
import { useZodForm } from '@/lib/forms';
import { HttpRequestError } from '@/lib/http';
import { httpErrorCopy } from '@/lib/inertia-errors';
import { useCreateCustomer } from '../composables/useCreateCustomer';
import { useCustomerOptions } from '../composables/useCustomerOptions';
import { quickCustomerSchema, type QuickCustomerValues } from '../schemas/customer';
import type { CustomerOption } from '../signers';

/* libphonenumber downloads with the field, not with the page shell. */
const PhoneField = defineAsyncComponent({
    loader: () => import('@/Components/Forms/PhoneField.vue'),
    loadingComponent: () => h(Skeleton, { class: 'h-[3.9rem] w-full' }),
    delay: 0,
});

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
    /** The caller's write is in flight. */
    processing?: boolean;
    /** The caller's write was refused. */
    failure?: string | null;
}>();

const emit = defineEmits<{ pick: [option: CustomerOption]; close: [] }>();

const page = usePage<{ authPermissions?: string[] }>();
const canCreate = computed(() => page.props.authPermissions?.includes('CREATE_CUSTOMER') ?? false);

/* --- Choosing ------------------------------------------------------------- */

const DEBOUNCE_MS = 250;
const MISSING_CHOICE = 'Choose a customer from the list.';

const search = shallowRef('');
const term = refDebounced(search, DEBOUNCE_MS);
const { options, isSearching, isError, retry } = useCustomerOptions(term);

const offered = computed(() => {
    const taken = new Set(excluded);

    return options.value.filter((option) => !taken.has(String(option.value)));
});

const chosen = shallowRef<CustomerOption | null>(null);
const attempts = shallowRef(0);
const missing = shallowRef<string | undefined>();

const choose = (uuid: string | null): void => {
    missing.value = undefined;
    chosen.value = offered.value.find((option) => String(option.value) === uuid) ?? null;
};

/* --- Adding --------------------------------------------------------------- */

const BLANK: QuickCustomerValues = { first_name: '', last_name: '', email: '', cell_phone: '' };

const creating = shallowRef(false);
const { form, errors, submit, submitAttempts, touch, setField, setFields } =
    useZodForm<QuickCustomerValues>({ initial: { ...BLANK }, schema: quickCustomerSchema });
const { mutateAsync, isLoading: saving } = useCreateCustomer();

const refusedFields = shallowRef<Readonly<Record<string, string>>>({});
const refusedMessage = shallowRef<string | null>(null);

const clearRefusal = (): void => {
    refusedFields.value = {};
    refusedMessage.value = null;
};

const change = (field: keyof QuickCustomerValues, value: string): void => {
    clearRefusal();
    setField(field, value);
};

const fieldError = (field: keyof QuickCustomerValues): string | undefined =>
    refusedFields.value[field] ?? errors.value[field];

const report = (cause: unknown): void => {
    if (!(cause instanceof HttpRequestError)) {
        refusedMessage.value = 'The customer could not be saved. Try again.';
    } else if (Object.keys(cause.fieldErrors).length > 0) {
        refusedFields.value = cause.fieldErrors;
    } else {
        /* Status 0 is a timeout or a lost connection, which carries our own words. */
        refusedMessage.value = cause.status > 0 ? httpErrorCopy(cause.status) : cause.message;
    }
};

const create = async (): Promise<void> => {
    clearRefusal();

    try {
        const person = await mutateAsync(quickCustomerSchema.parse(form.data()));

        chosen.value = person;
        missing.value = undefined;
        setFields({ ...BLANK });
        creating.value = false;
    } catch (cause) {
        report(cause);
    }
};

/* --- The dialog ----------------------------------------------------------- */

const dialogErrors = computed(() =>
    creating.value ? { ...errors.value, ...refusedFields.value } : { customer: missing.value },
);

const onSubmit = (): void => {
    if (creating.value) {
        if (!saving.value) {
            submit(() => void create());
        }

        return;
    }

    attempts.value += 1;

    if (chosen.value === null) {
        missing.value = MISSING_CHOICE;

        return;
    }

    emit('pick', chosen.value);
};

/* "Back" from the new customer form, "Cancel" from the list. */
const onClose = (): void => {
    if (creating.value) {
        creating.value = false;
    } else {
        emit('close');
    }
};
</script>

<template>
    <FormDialog
        :open="true"
        :title="creating ? 'New customer' : title"
        :description="creating ? 'They are saved as a customer and selected for you.' : description"
        :errors="dialogErrors"
        :processing="processing || saving"
        :submit-attempts="creating ? submitAttempts : attempts"
        :guard-dirty="false"
        :submit-label="creating ? 'Create and select' : submitLabel"
        :cancel-label="creating ? 'Back' : 'Cancel'"
        :failure="creating ? refusedMessage : null"
        content-class="max-sm:top-auto max-sm:bottom-0 max-sm:left-0 max-sm:max-w-full max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none"
        @update:open="(open: boolean) => !open && onClose()"
        @submit="onSubmit"
    >
        <template v-if="creating">
            <div class="grid gap-3 sm:grid-cols-2">
                <PersonNameField
                    label="First name"
                    name="first_name"
                    required
                    autofocus
                    autocomplete="off"
                    :disabled="saving"
                    :model-value="form.first_name"
                    :error="fieldError('first_name')"
                    @update:model-value="change('first_name', $event)"
                    @blur="touch('first_name')"
                />
                <PersonNameField
                    label="Last name"
                    name="last_name"
                    required
                    autocomplete="off"
                    :disabled="saving"
                    :model-value="form.last_name"
                    :error="fieldError('last_name')"
                    @update:model-value="change('last_name', $event)"
                    @blur="touch('last_name')"
                />
            </div>
            <TextField
                label="Email"
                name="email"
                type="email"
                required
                autocomplete="off"
                autocapitalize="none"
                maxlength="255"
                :disabled="saving"
                :model-value="form.email"
                :error="fieldError('email')"
                @update:model-value="change('email', $event)"
                @blur="touch('email')"
            />
            <PhoneField
                label="Cell phone"
                name="cell_phone"
                :disabled="saving"
                :model-value="form.cell_phone"
                :error="fieldError('cell_phone')"
                @update:model-value="(value: string) => change('cell_phone', value)"
                @blur="touch('cell_phone')"
            />
        </template>
        <template v-else>
            <FormAlert :message="failure" />
            <FilterSelectField
                v-model:search="search"
                label="Customer"
                name="customer"
                required
                placeholder="Choose a customer"
                search-placeholder="Search customers…"
                empty-text="No customers found."
                :model-value="chosen ? String(chosen.value) : null"
                :selected-label="chosen?.label"
                :options="offered"
                :loading="isSearching"
                :failure="isError ? 'The list could not be loaded.' : null"
                :error="missing"
                :disabled="processing"
                @update:model-value="choose"
                @retry="retry"
            />
            <Button
                v-if="canCreate"
                variant="ghost"
                :disabled="processing"
                @click="creating = true"
            >
                <UserPlus class="size-4" aria-hidden="true" />
                Create new customer
            </Button>
        </template>
    </FormDialog>
</template>
