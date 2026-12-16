<script setup lang="ts">
/**
 * Create and edit share the address; only a new property also collects its
 * signers. Picking an address fills the city, state, ZIP and coordinates;
 * editing any of them by hand drops the coordinates, which would otherwise
 * point at the previous place.
 */
import { computed, shallowRef, useTemplateRef } from 'vue';
import { router } from '@inertiajs/vue3';
import AddressAutocompleteField from '@/Components/Forms/AddressAutocompleteField.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import StickyFormBar from '@/Components/Forms/StickyFormBar.vue';
import TextField from '@/Components/Forms/TextField.vue';
import UnsavedChangesDialog from '@/Components/Forms/UnsavedChangesDialog.vue';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/Components/ui/card';
import {
    useFocusFirstInvalid,
    useFocusOnRejection,
    useUnsavedChangesWarning,
    useZodForm,
} from '@/lib/forms';
import { createUnitTracker } from '@/lib/address-unit';
import type { AddressSelection } from '@/lib/google-maps';
import { formFailureHandlers } from '@/lib/inertia-errors';
import { useNavigationGuard } from '@/lib/leave-guard';
import SignerFields from './SignerFields.vue';
import {
    coordinateText,
    newPropertySchema,
    propertyFormValues,
    propertySchema,
    type PropertyFormValues,
} from '../schemas/property';
import { SIGNER_ROLES, type CustomerOption, type PropertyRole } from '../signers';
import { isUsState, US_STATE_OPTIONS } from '../states';

/* Two roots (form and dialog). */
defineOptions({ inheritAttrs: false });

const {
    property = undefined,
    initialCustomer = null,
    googleMapsApiKey,
} = defineProps<{
    property?: Modules.Customers.Data.PropertyData;
    /** The customer a new property is started from. */
    initialCustomer?: CustomerOption | null;
    googleMapsApiKey: string;
}>();

/* One record per instance: the pages key this component by uuid. */
const initial = property;
const firstOwner = initial === undefined ? initialCustomer : null;

const { form, errors, submit, submitAttempts, touch, setField, setFields } =
    useZodForm<PropertyFormValues>({
        initial: propertyFormValues(
            initial,
            firstOwner === null ? undefined : String(firstOwner.value),
        ),
        schema: initial === undefined ? newPropertySchema : propertySchema,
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

const signers = shallowRef<Partial<Record<PropertyRole, CustomerOption>>>(
    firstOwner === null ? {} : { owner: firstOwner },
);

const chooseSigners = (next: Partial<Record<PropertyRole, CustomerOption>>): void => {
    signers.value = next;
    setField(
        'customers',
        SIGNER_ROLES.flatMap((role) => {
            const chosen = next[role];

            return chosen === undefined ? [] : [{ customer_uuid: String(chosen.value), role }];
        }),
    );
};

/* The server reports a row (`customers.0.role`); the card shows one message. */
const signersError = computed(
    () =>
        Object.entries(errors.value).find(
            ([key]) => key === 'customers' || key.startsWith('customers.'),
        )?.[1],
);

/* An imported state that is not a USPS code stays selectable. */
const stateOptions = computed(() =>
    form.state === '' || isUsState(form.state)
        ? US_STATE_OPTIONS
        : [{ value: form.state, label: form.state }, ...US_STATE_OPTIONS],
);

const summary = computed(
    () => [form.address, form.city].filter(Boolean).join(', ') || 'New property',
);

const moveTo = (field: 'address' | 'city' | 'state' | 'zip_code', value: string): void => {
    setFields({ [field]: value, latitude: '', longitude: '' });
};

const picksAnotherPlace = createUnitTracker(initial?.address ?? '', initial?.zip_code ?? '');

const onAddressSelect = (selection: AddressSelection): void => {
    setFields({
        address: selection.address,
        address_2: picksAnotherPlace(selection) ? '' : form.address_2,
        city: selection.city || form.city,
        state: isUsState(selection.state) ? selection.state : form.state,
        zip_code: selection.zip_code || form.zip_code,
        latitude: coordinateText(selection.latitude),
        longitude: coordinateText(selection.longitude),
    });
};

const backTo = computed(() => {
    if (initial !== undefined) {
        return `/properties/${initial.uuid}`;
    }

    return firstOwner === null ? '/properties' : `/customers/${firstOwner.value}`;
});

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
            form.post('/properties', options);

            return;
        }

        /* An update sends the address only. */
        form.transform((values) => ({
            address: values.address,
            address_2: values.address_2,
            city: values.city,
            state: values.state,
            zip_code: values.zip_code,
            latitude: values.latitude,
            longitude: values.longitude,
        })).put(`/properties/${initial.uuid}`, options);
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
            <FormAlert :message="submitError" />
        </div>

        <Card>
            <CardHeader>
                <CardTitle>Address</CardTitle>
                <CardDescription>
                    Start typing the street and pick a suggestion to fill the rest.
                </CardDescription>
            </CardHeader>
            <CardContent class="grid gap-5 sm:grid-cols-6">
                <div class="sm:col-span-4">
                    <AddressAutocompleteField
                        label="Street address"
                        name="address"
                        required
                        :api-key="googleMapsApiKey"
                        :model-value="form.address"
                        :error="errors.address"
                        @update:model-value="(value: string) => moveTo('address', value)"
                        @address-select="onAddressSelect"
                        @blur="touch('address')"
                    />
                </div>
                <div class="sm:col-span-2">
                    <TextField
                        label="Apt, suite, unit"
                        name="address_2"
                        autocomplete="off"
                        maxlength="255"
                        :model-value="form.address_2"
                        :error="errors.address_2"
                        @update:model-value="setField('address_2', $event)"
                        @blur="touch('address_2')"
                    />
                </div>
                <div class="sm:col-span-2">
                    <TextField
                        label="City"
                        name="city"
                        autocomplete="off"
                        maxlength="120"
                        :model-value="form.city"
                        :error="errors.city"
                        @update:model-value="moveTo('city', $event)"
                        @blur="touch('city')"
                    />
                </div>
                <div class="sm:col-span-2">
                    <SelectField
                        label="State"
                        name="state"
                        placeholder="Choose"
                        :options="stateOptions"
                        :model-value="form.state || null"
                        :error="errors.state"
                        @update:model-value="moveTo('state', String($event ?? ''))"
                        @blur="touch('state')"
                    />
                </div>
                <div class="sm:col-span-2">
                    <TextField
                        label="ZIP code"
                        name="zip_code"
                        autocomplete="off"
                        maxlength="20"
                        :model-value="form.zip_code"
                        :error="errors.zip_code"
                        @update:model-value="moveTo('zip_code', $event)"
                        @blur="touch('zip_code')"
                    />
                </div>
            </CardContent>
        </Card>

        <Card v-if="!initial">
            <CardHeader>
                <CardTitle>Signers</CardTitle>
                <CardDescription>
                    Up to three: the owner, a co-owner and an additional signer.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <SignerFields
                    :model-value="signers"
                    :error="signersError"
                    :disabled="form.processing"
                    @update:model-value="chooseSigners"
                />
            </CardContent>
        </Card>

        <StickyFormBar
            :summary="summary"
            :is-dirty="form.isDirty"
            :processing="form.processing"
            :submit-label="initial ? 'Save changes' : 'Create property'"
            cancel-label="Cancel"
            :idle-label="initial ? 'Record loaded' : 'New record'"
            idle-tone="neutral"
            :processing-label="initial ? 'Saving…' : 'Creating…'"
            @cancel="router.visit(backTo)"
        />
    </form>

    <UnsavedChangesDialog :guard="guard" />
</template>
