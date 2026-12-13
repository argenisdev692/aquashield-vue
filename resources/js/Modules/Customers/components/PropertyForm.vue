<script setup lang="ts">
/**
 * Create and edit share this form. Picking an address fills the city, state, ZIP
 * and coordinates; editing any of them by hand drops the coordinates, which would
 * otherwise point at the previous place.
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
import { propertyFormValues, propertySchema, type PropertyFormValues } from '../schemas/property';
import { isUsState, US_STATE_OPTIONS } from '../states';

/* Two roots (form and dialog). */
defineOptions({ inheritAttrs: false });

const {
    property = undefined,
    customer = null,
    roles = [],
    googleMapsApiKey,
} = defineProps<{
    property?: Modules.Customers.Data.PropertyData;
    /** The customer a new property is registered for. */
    customer?: Modules.Customers.Data.LinkOptionData | null;
    roles?: readonly Shared.Application.DTOs.SelectOptionData[];
    googleMapsApiKey: string;
}>();

/* One record per instance: the edit page keys this component by uuid. */
const initial = property;
const forCustomer = initial === undefined ? customer : null;

const { form, errors, submit, submitAttempts, touch, setField, setFields } =
    useZodForm<PropertyFormValues>({
        initial: propertyFormValues(initial),
        schema: propertySchema,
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

const summary = computed(
    () => [form.address, form.city].filter(Boolean).join(', ') || 'New property',
);

const moveTo = (field: 'address' | 'city' | 'state' | 'zip_code', value: string): void => {
    setFields({ [field]: value, latitude: null, longitude: null });
};

const picksAnotherPlace = createUnitTracker(initial?.address ?? '', initial?.zip_code ?? '');

const onAddressSelect = (selection: AddressSelection): void => {
    setFields({
        address: selection.address,
        address_2: picksAnotherPlace(selection) ? '' : form.address_2,
        city: selection.city || form.city,
        state: isUsState(selection.state) ? selection.state : form.state,
        zip_code: selection.zip_code || form.zip_code,
        latitude: selection.latitude,
        longitude: selection.longitude,
    });
};

const backTo = computed(() => {
    if (initial !== undefined) {
        return `/properties/${initial.uuid}`;
    }

    return forCustomer === null ? '/properties' : `/customers/${forCustomer.uuid}`;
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
        const payload = form.transform(({ role, ...address }) =>
            forCustomer === null ? address : { ...address, role, customer_uuid: forCustomer.uuid },
        );

        if (initial === undefined) {
            payload.post('/properties', options);

            return;
        }

        payload.put(`/properties/${initial.uuid}`, options);
    });
};
</script>

<template>
    <form
        class="mx-auto mt-6 flex max-w-3xl flex-col gap-6"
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
                        maxlength="100"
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
                        required
                        autocomplete="off"
                        maxlength="100"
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
                        required
                        placeholder="Choose"
                        :options="US_STATE_OPTIONS"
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
                        required
                        autocomplete="off"
                        maxlength="10"
                        :model-value="form.zip_code"
                        :error="errors.zip_code"
                        @update:model-value="moveTo('zip_code', $event)"
                        @blur="touch('zip_code')"
                    />
                </div>
            </CardContent>
        </Card>

        <Card v-if="forCustomer">
            <CardHeader>
                <CardTitle>Customer</CardTitle>
                <CardDescription>{{ forCustomer.label }}</CardDescription>
            </CardHeader>
            <CardContent class="sm:max-w-xs">
                <SelectField
                    label="Role on this property"
                    name="role"
                    required
                    :options="roles"
                    :model-value="form.role"
                    :error="errors.role"
                    @update:model-value="setField('role', String($event ?? ''))"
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
