<script setup lang="ts">
/** Create and edit share this form. The server stays authoritative. */
import { capitalizeWords } from '@/lib/names';
import { computed, defineAsyncComponent, h, shallowRef, useTemplateRef } from 'vue';
import { router } from '@inertiajs/vue3';
import ChunkLoadError from '@/Components/ChunkLoadError.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import PersonNameField from '@/Components/Forms/PersonNameField.vue';
import StickyFormBar from '@/Components/Forms/StickyFormBar.vue';
import TextField from '@/Components/Forms/TextField.vue';
import UnsavedChangesDialog from '@/Components/Forms/UnsavedChangesDialog.vue';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import { Skeleton } from '@/Components/ui/skeleton';
import {
    useFocusFirstInvalid,
    useFocusOnRejection,
    useUnsavedChangesWarning,
    useZodForm,
} from '@/lib/forms';
import { formFailureHandlers } from '@/lib/inertia-errors';
import { useNavigationGuard } from '@/lib/leave-guard';
import {
    customerFormValues,
    customerSchema,
    newCustomerSchema,
    type CustomerFormValues,
} from '../schemas/customer';

/* libphonenumber downloads with the field, not with the page shell. */
const PhoneField = defineAsyncComponent({
    loader: () => import('@/Components/Forms/PhoneField.vue'),
    loadingComponent: () => h(Skeleton, { class: 'h-[3.9rem] w-full' }),
    errorComponent: ChunkLoadError,
    delay: 0,
});

/* Two roots (form and dialog). */
defineOptions({ inheritAttrs: false });

const { customer = undefined } = defineProps<{ customer?: Modules.Customers.Data.CustomerData }>();

/* One record per instance: the edit page keys this component by uuid. */
const initial = customer;
/* Read once: a refused save refreshes the props, and must not adopt the newer version. */
const openedVersion = initial?.updated_at ?? null;

const { form, errors, submit, submitAttempts, touch, setField } = useZodForm<CustomerFormValues>({
    initial: customerFormValues(initial),
    schema: initial === undefined ? newCustomerSchema : customerSchema,
});

useUnsavedChangesWarning(() => form.isDirty);
const guard = useNavigationGuard(() => form.isDirty);

const submitError = shallowRef<string | null>(null);
const alerts = useTemplateRef<HTMLElement>('alerts');
useFocusOnRejection(
    () => form.processing,
    () => alerts.value,
);
useFocusFirstInvalid(submitAttempts, errors);

const summary = computed(() => `${form.first_name} ${form.last_name}`.trim() || 'New customer');

const cancel = (): void => {
    router.visit(initial === undefined ? '/customers' : `/customers/${initial.uuid}`);
};

const onSubmit = (): void => {
    submit(() => {
        submitError.value = null;

        const options = {
            preserveScroll: true,
            preserveState: 'errors' as const,
            ...formFailureHandlers((message) => {
                submitError.value = message;
            }),
        };

        if (initial === undefined) {
            form.post('/customers', options);

            return;
        }

        form.transform((values) => ({ ...values, updated_at: openedVersion })).put(
            `/customers/${initial.uuid}`,
            options,
        );
    });
};
</script>

<template>
    <form
        class="mt-6 flex flex-col gap-6"
        novalidate
        :inert="form.processing"
        @submit.prevent="onSubmit"
    >
        <div ref="alerts" class="flex flex-col gap-3 empty:hidden">
            <FormAlert :message="errors.updated_at ?? submitError" />
        </div>

        <Card>
            <CardHeader>
                <CardTitle>Customer</CardTitle>
            </CardHeader>
            <CardContent class="grid gap-5 sm:grid-cols-2">
                <!-- `off`: the browser would offer the user's own details. -->
                <PersonNameField
                    label="First name"
                    name="first_name"
                    required
                    :autofocus="!initial"
                    autocomplete="off"
                    :model-value="form.first_name"
                    :error="errors.first_name"
                    @update:model-value="setField('first_name', $event)"
                    @blur="touch('first_name')"
                />
                <PersonNameField
                    label="Last name"
                    name="last_name"
                    required
                    autocomplete="off"
                    :model-value="form.last_name"
                    :error="errors.last_name"
                    @update:model-value="setField('last_name', $event)"
                    @blur="touch('last_name')"
                />
                <div class="sm:col-span-2">
                    <TextField
                        label="Occupation"
                        name="occupation"
                        maxlength="120"
                        autocapitalize="words"
                        :model-value="form.occupation"
                        :error="errors.occupation"
                        @update:model-value="setField('occupation', capitalizeWords($event))"
                        @blur="touch('occupation')"
                    />
                </div>
            </CardContent>
        </Card>

        <Card>
            <CardHeader>
                <CardTitle>Contact</CardTitle>
                <CardDescription>
                    {{
                        initial
                            ? 'The email is required; phones are optional.'
                            : 'The email and cell phone are required.'
                    }}
                </CardDescription>
            </CardHeader>
            <CardContent class="grid gap-5 sm:grid-cols-2">
                <div class="sm:col-span-2">
                    <TextField
                        label="Email"
                        name="email"
                        type="email"
                        required
                        autocomplete="off"
                        autocapitalize="none"
                        maxlength="255"
                        :model-value="form.email"
                        :error="errors.email"
                        @update:model-value="setField('email', $event)"
                        @blur="touch('email')"
                    />
                </div>
                <PhoneField
                    label="Cell phone"
                    name="cell_phone"
                    :required="!initial"
                    :model-value="form.cell_phone"
                    :error="errors.cell_phone"
                    @update:model-value="(value: string) => setField('cell_phone', value)"
                    @blur="touch('cell_phone')"
                />
                <PhoneField
                    label="Home phone"
                    name="home_phone"
                    :model-value="form.home_phone"
                    :error="errors.home_phone"
                    @update:model-value="(value: string) => setField('home_phone', value)"
                    @blur="touch('home_phone')"
                />
            </CardContent>
        </Card>

        <StickyFormBar
            :summary="summary"
            :is-dirty="form.isDirty"
            :processing="form.processing"
            :submit-label="initial ? 'Save changes' : 'Create customer'"
            cancel-label="Cancel"
            :idle-label="initial ? 'Record loaded' : 'New record'"
            idle-tone="neutral"
            :processing-label="initial ? 'Saving…' : 'Creating…'"
            @cancel="cancel"
        />
    </form>

    <UnsavedChangesDialog :guard="guard" />
</template>
