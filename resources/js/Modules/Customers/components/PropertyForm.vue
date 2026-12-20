<script setup lang="ts">
/**
 * Create and edit share the address; only a new property also collects its
 * signers. Picking an address fills the city, state, ZIP and coordinates;
 * editing any of them by hand drops the coordinates, which would otherwise
 * point at the previous place.
 */
import { computed, shallowRef, useTemplateRef } from 'vue';
import { router } from '@inertiajs/vue3';
import { Home, MapPin, MapPinned, Users } from '@lucide/vue';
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
    canCreateCustomer = false,
} = defineProps<{
    property?: Modules.Customers.Data.PropertyData;
    /** The customer a new property is started from. */
    initialCustomer?: CustomerOption | null;
    googleMapsApiKey: string;
    /** Only a new property picks people, so the edit page leaves it out. */
    canCreateCustomer?: boolean;
}>();

/* One record per instance: the pages key this component by uuid. */
const initial = property;
/* Read once: a refused save refreshes the props, and must not adopt the newer version. */
const openedVersion = initial?.updated_at ?? null;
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

const moveTo = (
    field: 'address' | 'city' | 'state' | 'zip_code' | 'country',
    value: string,
): void => {
    setFields({ [field]: value, latitude: '', longitude: '' });
};

const typeCountry = (value: string): void => {
    moveTo(
        'country',
        value
            .replace(/[^A-Za-z]/g, '')
            .slice(0, 2)
            .toUpperCase(),
    );
};

const pinned = computed(() => form.latitude !== '' && form.longitude !== '');
/* Four decimals is about ten metres: enough to read, never the stored precision. */
const shortCoordinate = (value: string): string => Number(value).toFixed(4);

const picksAnotherPlace = createUnitTracker(initial?.address ?? '', initial?.zip_code ?? '');

const onAddressSelect = (selection: AddressSelection): void => {
    setFields({
        address: selection.address,
        address_2: picksAnotherPlace(selection) ? '' : form.address_2,
        city: selection.city || form.city,
        state: isUsState(selection.state) ? selection.state : form.state,
        zip_code: selection.zip_code || form.zip_code,
        /* The search is limited to US addresses. */
        country: 'US',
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

        /* An update sends the address and the version it was read at, never the people. */
        form.transform((values) => ({
            address: values.address,
            address_2: values.address_2,
            city: values.city,
            state: values.state,
            zip_code: values.zip_code,
            country: values.country,
            latitude: values.latitude,
            longitude: values.longitude,
            updated_at: openedVersion,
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
            <FormAlert :message="errors.updated_at ?? submitError" />
        </div>

        <Card>
            <CardHeader>
                <CardTitle class="flex items-center gap-2">
                    <Home class="text-aq-accent size-4" aria-hidden="true" />
                    Address
                </CardTitle>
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
                        label="Apartment, suite or unit"
                        name="address_2"
                        hint="Optional. Cleared when you pick another address."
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
                    <!-- The list is of US states; elsewhere the region is typed. -->
                    <TextField
                        v-if="form.country !== 'US'"
                        label="State or region"
                        name="state"
                        autocomplete="off"
                        maxlength="60"
                        :model-value="form.state"
                        :error="errors.state"
                        @update:model-value="moveTo('state', $event)"
                        @blur="touch('state')"
                    />
                    <SelectField
                        v-else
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
                <div class="sm:col-span-2">
                    <TextField
                        label="Country"
                        name="country"
                        autocomplete="off"
                        autocapitalize="characters"
                        maxlength="2"
                        hint="Two-letter code, for example US."
                        :model-value="form.country"
                        :error="errors.country"
                        @update:model-value="typeCountry"
                        @blur="touch('country')"
                    />
                </div>
                <p
                    role="status"
                    class="flex items-center gap-2 rounded-lg px-3 py-2 text-xs sm:col-span-6"
                    :class="
                        pinned
                            ? 'bg-aq-success/10 text-aq-success-strong'
                            : 'bg-surface-100 text-surface-600 dark:bg-surface-800 dark:text-surface-300'
                    "
                >
                    <component
                        :is="pinned ? MapPinned : MapPin"
                        class="size-4 shrink-0"
                        aria-hidden="true"
                    />
                    {{
                        pinned
                            ? `Pinned on the map (${shortCoordinate(form.latitude)}, ${shortCoordinate(form.longitude)}).`
                            : 'Not pinned on the map yet. Pick a suggestion from the address search to pin it.'
                    }}
                </p>
            </CardContent>
        </Card>

        <Card v-if="!initial">
            <CardHeader>
                <CardTitle class="flex items-center gap-2">
                    <Users class="text-aq-accent size-4" aria-hidden="true" />
                    People on this property
                </CardTitle>
                <CardDescription>
                    Who owns it or signs for it. A property is created together with its owner.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <SignerFields
                    :model-value="signers"
                    :error="signersError"
                    :disabled="form.processing"
                    :can-create-customer="canCreateCustomer"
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
