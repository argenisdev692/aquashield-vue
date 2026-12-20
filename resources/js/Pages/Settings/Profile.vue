<script setup lang="ts">
/**
 * The account screen: identity, address, password and security. Profile, address
 * and password writes go to Fortify's routes; the security panels own their own
 * reads through module composables. Inactive panels stay mounted so drafts
 * survive a tab switch.
 */
import { computed, onMounted, shallowRef } from 'vue';
import { Head, usePage } from '@inertiajs/vue3';
import { useEventListener } from '@vueuse/core';
import {
    BadgeCheck,
    KeyRound,
    MailWarning,
    MapPin,
    ScanFace,
    ShieldCheck,
    UserRound,
} from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import AvatarCropperField from '@/Components/Forms/AvatarCropperField.vue';
import DateField from '@/Components/Forms/DateField.vue';
import FormActions from '@/Components/Forms/FormActions.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import PhoneField from '@/Components/Forms/PhoneField.vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import PersonNameField from '@/Components/Forms/PersonNameField.vue';
import TextField from '@/Components/Forms/TextField.vue';
import UnsavedChangesDialog from '@/Components/Forms/UnsavedChangesDialog.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Avatar, AvatarFallback, AvatarImage } from '@/Components/ui/avatar';
import { Tabs, TabsList, TabsPanel, TabsTab } from '@/Components/ui/tabs';
import { Tag } from '@/Components/ui/tag';
import { todayLocalIso } from '@/lib/date';
import { useUnsavedChangesWarning, useZodForm } from '@/lib/forms';
import { useNavigationGuard } from '@/lib/leave-guard';
import { usePasskeys } from '@/Modules/Auth/composables/usePasskeys';
import { useFormFailure } from '@/Modules/Auth/composables/useFormFailure';
import { useProfilePhotoUpload } from '@/Modules/Auth/composables/useProfilePhotoUpload';
import { isGender } from '@/Modules/Users/schemas/profileFields';
import {
    profileAddressSchema,
    profileDetailsSchema,
    toProfileAddressForm,
    toProfileDetailsForm,
    updatePasswordSchema,
} from '@/Modules/Users/schemas/profileSettings';
import AddressSection from './components/AddressSection.vue';
import PasskeySection from './components/PasskeySection.vue';
import PasswordSection from './components/PasswordSection.vue';
import SecuritySection from './components/SecuritySection.vue';
import SettingsCard from './components/SettingsCard.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { user, twoFactorEnabled, twoFactorConfirmed } = defineProps<{
    user: App.Data.Auth.UserData;
    googleMapsApiKey: string;
    twoFactorEnabled: boolean;
    twoFactorConfirmed: boolean;
    passkeys: App.Data.Auth.PasskeyData[];
    passkeysCount: number;
}>();

/* Tabs follow the URL hash, so a link can open one directly. */
const TABS = [
    { value: 'profile', label: 'Profile', icon: UserRound },
    { value: 'address', label: 'Address', icon: MapPin },
    { value: 'password', label: 'Password', icon: KeyRound },
    { value: 'security', label: 'Security', icon: ShieldCheck },
];

const page = usePage();
const tabFromHash = (hash: string): string => {
    const raw = hash.replace('#', '');
    const candidate = raw === 'two-factor' ? 'security' : raw;

    return TABS.some((item) => item.value === candidate) ? candidate : 'profile';
};

const tab = shallowRef(tabFromHash(window.location.hash || `#${page.url.split('#')[1] ?? ''}`));
const syncFromHash = (): void => {
    if (window.location.hash !== '') {
        tab.value = tabFromHash(window.location.hash);
    }
};
// An Inertia visit may write the hash after this component is set up.
onMounted(syncFromHash);
useEventListener(window, 'hashchange', syncFromHash);

const changeTab = (next: string | number | undefined): void => {
    tab.value = String(next);
    window.history.replaceState(
        window.history.state,
        '',
        `${window.location.pathname}${window.location.search}#${tab.value}`,
    );
};

/* Forms */
const {
    form: details,
    errors: detailErrors,
    submit: submitDetails,
    submitAttempts: detailAttempts,
    touch: touchDetails,
    setField: setDetail,
} = useZodForm({ initial: toProfileDetailsForm(user), schema: profileDetailsSchema });

const {
    form: address,
    errors: addressErrors,
    submit: submitAddress,
    submitAttempts: addressAttempts,
    touch: touchAddress,
    setFields: setAddress,
} = useZodForm({ initial: toProfileAddressForm(user), schema: profileAddressSchema });

const {
    form: password,
    errors: passwordErrors,
    submit: submitPassword,
    submitAttempts: passwordAttempts,
    touch: touchPassword,
    setField: setPassword,
} = useZodForm({
    initial: { current_password: '', password: '', password_confirmation: '' },
    schema: updatePasswordSchema,
});

/* One per form, so a refusal shows on the tab that was saved. */
const detailsFailure = useFormFailure();
const addressFailure = useFormFailure();
const passwordFailure = useFormFailure();

const isDirty = computed(() => details.isDirty || address.isDirty || password.isDirty);
const guard = useNavigationGuard(isDirty);
useUnsavedChangesWarning(isDirty);

const saveDetails = (): void =>
    submitDetails(() =>
        details.put('/user/profile-information', {
            ...detailsFailure.handlers,
            preserveScroll: true,
            // The credential must not stay in the form for the next change.
            onSuccess: () => {
                details.reset('current_password');
                details.defaults();
            },
        }),
    );

const saveAddress = (): void =>
    submitAddress(() => {
        /*
         * Fortify always validates the identity fields, so the address write
         * sends the stored identity: "Save address" must not save a draft name.
         */
        address
            .transform((data) => ({
                first_name: user.first_name,
                last_name: user.last_name ?? '',
                username: user.username ?? '',
                email: user.email,
                phone: user.phone ?? '',
                date_of_birth: user.date_of_birth ?? '',
                gender: user.gender,
                ...data,
            }))
            .put('/user/profile-information', {
                ...addressFailure.handlers,
                preserveScroll: true,
                onSuccess: () => address.defaults(),
            });
    });

const savePassword = (): void =>
    submitPassword(() =>
        password.put('/user/password', {
            ...passwordFailure.handlers,
            preserveScroll: true,
            onSuccess: () => {
                password.reset();
                password.defaults();
            },
        }),
    );

const emailChanged = computed(
    () => details.email.trim().toLowerCase() !== user.email.trim().toLowerCase(),
);
const setGender = (value: string | number | null): void => {
    const next = typeof value === 'string' ? value : null;

    setDetail('gender', isGender(next) ? next : null);
};

const GENDERS = [
    { label: 'Male', value: 'male' },
    { label: 'Female', value: 'female' },
    { label: 'Other', value: 'other' },
];

/* Photo */
const photo = shallowRef<File | null>(null);
const { uploading, error: photoError, upload, remove: removePhoto } = useProfilePhotoUpload();

const onPhoto = (file: File | null): void => {
    photo.value = file;

    if (file !== null) {
        void upload(file);
    }
};

/* Security */
const { supported, adding, removingId, add, remove, confirmPassword, confirmWithPasskey } =
    usePasskeys();

/* Summary */
const initials = computed(
    () =>
        user.name
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part.charAt(0).toUpperCase())
            .join('') || 'AS',
);

const completeness = computed(() => {
    const parts = [
        user.first_name,
        user.last_name,
        user.username,
        user.phone,
        user.date_of_birth,
        user.address,
        user.city,
        user.state,
        user.zip_code,
        user.country,
        user.profile_photo_url,
    ];
    const filled = parts.filter((part) => typeof part === 'string' && part.trim() !== '').length;

    return Math.round((filled / parts.length) * 100);
});

const totp = computed(() => {
    if (!twoFactorEnabled) {
        return { variant: 'outline' as const, label: 'TOTP off' };
    }

    return twoFactorConfirmed
        ? { variant: 'success' as const, label: 'TOTP on' }
        : { variant: 'warning' as const, label: 'TOTP setup incomplete' };
});
</script>

<template>
    <Head title="Settings" />
    <PageHeader title="Settings" />

    <div class="mt-6 w-full space-y-6">
        <section
            class="border-aq-shell-line from-surface-0 via-surface-0 to-aq-accent/5 dark:from-surface-900 dark:via-surface-900 dark:to-aq-accent/10 overflow-hidden rounded-2xl border bg-linear-to-br p-5 shadow-sm sm:p-6"
        >
            <div class="flex flex-col gap-5 sm:flex-row sm:items-start">
                <Avatar class="border-aq-shell-line size-16 border shadow-sm">
                    <AvatarImage
                        v-if="user.profile_photo_url"
                        :src="user.profile_photo_url"
                        :alt="user.name"
                    />
                    <AvatarFallback
                        class="bg-aq-accent/15 text-aq-accent-text text-lg font-semibold"
                    >
                        {{ initials }}
                    </AvatarFallback>
                </Avatar>
                <div class="min-w-0 flex-1">
                    <div class="flex flex-wrap items-center gap-2">
                        <h2
                            class="font-heading text-surface-900 dark:text-surface-0 text-xl font-semibold tracking-tight"
                        >
                            {{ user.name }}
                        </h2>
                        <Tag :variant="user.email_verified ? 'success' : 'warning'">
                            <component
                                :is="user.email_verified ? BadgeCheck : MailWarning"
                                class="mr-1 size-3"
                                aria-hidden="true"
                            />
                            {{ user.email_verified ? 'Email verified' : 'Email unverified' }}
                        </Tag>
                        <Tag :variant="passkeysCount > 0 ? 'success' : 'outline'">
                            <ScanFace class="mr-1 size-3" aria-hidden="true" />
                            {{ passkeysCount > 0 ? `Passkey ×${passkeysCount}` : 'No passkey' }}
                        </Tag>
                        <Tag :variant="totp.variant">
                            <ShieldCheck class="mr-1 size-3" aria-hidden="true" />
                            {{ totp.label }}
                        </Tag>
                    </div>
                    <p class="text-surface-600 dark:text-surface-300 mt-1 truncate text-sm">
                        {{ user.email }}
                        <span v-if="user.username !== null" class="ml-2">@{{ user.username }}</span>
                    </p>
                    <div class="mt-4 max-w-md">
                        <div class="flex items-center justify-between text-xs">
                            <span class="text-surface-700 dark:text-surface-200 font-medium">
                                Profile completeness
                            </span>
                            <span class="text-surface-600 dark:text-surface-300 tabular-nums">
                                {{ completeness }}%
                            </span>
                        </div>
                        <div
                            role="progressbar"
                            aria-label="Profile completeness"
                            aria-valuemin="0"
                            aria-valuemax="100"
                            :aria-valuenow="completeness"
                            class="bg-surface-100 dark:bg-surface-800 mt-1.5 h-1.5 overflow-hidden rounded-full"
                        >
                            <div
                                class="bg-aq-accent h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none"
                                :style="{ width: `${completeness}%` }"
                            />
                        </div>
                        <p class="text-surface-500 dark:text-surface-300 mt-1.5 text-xs">
                            A complete profile makes it easier for the team to reach you.
                        </p>
                    </div>
                </div>
            </div>
        </section>

        <p
            v-if="!user.email_verified"
            role="alert"
            class="border-aq-warning/40 bg-aq-warning/10 text-surface-800 dark:text-surface-100 flex items-start gap-2 rounded-lg border px-3 py-2 text-sm"
        >
            <MailWarning class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            Your email address is not verified. Open the verification link sent to your inbox before
            signing in from a new device.
        </p>

        <Tabs :model-value="tab" @update:model-value="changeTab">
            <TabsList
                aria-label="Settings sections"
                class="border-aq-shell-line bg-surface-0 dark:bg-surface-900 rounded-xl border px-1"
            >
                <TabsTab v-for="item in TABS" :key="item.value" :value="item.value">
                    <component :is="item.icon" class="size-3.5" aria-hidden="true" />
                    {{ item.label }}
                </TabsTab>
            </TabsList>

            <TabsPanel value="profile" :padded="false" keep-mounted class="pt-6">
                <div class="grid gap-6">
                    <SettingsCard
                        title="Profile photo"
                        description="A clear headshot helps the team recognise you in the workspace."
                    >
                        <template #icon><UserRound class="size-4" aria-hidden="true" /></template>
                        <AvatarCropperField
                            label="Profile photo"
                            name="photo"
                            hint="PNG, JPEG or WebP. The image is cropped to a square before upload."
                            :model-value="photo"
                            :current-url="user.profile_photo_url"
                            :fallback="initials"
                            :error="photoError ?? undefined"
                            :disabled="uploading"
                            @update:model-value="onPhoto"
                            @remove="removePhoto"
                        />
                    </SettingsCard>

                    <SettingsCard
                        title="Personal information"
                        description="How your name, contact details and sign-in identity appear in AquaShield."
                    >
                        <template #icon><UserRound class="size-4" aria-hidden="true" /></template>
                        <template #action>
                            <Tag :variant="user.email_verified ? 'success' : 'warning'">
                                {{ user.email_verified ? 'Verified email' : 'Verify email' }}
                            </Tag>
                        </template>

                        <form class="flex flex-col gap-4" novalidate @submit.prevent="saveDetails">
                            <FormAlert :message="detailsFailure.failure.value" />
                            <FormErrorSummary
                                :errors="detailErrors"
                                :submit-attempts="detailAttempts"
                            />
                            <div class="grid gap-4 sm:grid-cols-2">
                                <PersonNameField
                                    label="First name"
                                    name="first_name"
                                    required
                                    autocomplete="given-name"
                                    :model-value="details.first_name"
                                    :error="detailErrors.first_name"
                                    @update:model-value="setDetail('first_name', $event)"
                                    @blur="touchDetails('first_name')"
                                />
                                <PersonNameField
                                    label="Last name"
                                    name="last_name"
                                    autocomplete="family-name"
                                    :model-value="details.last_name"
                                    :error="detailErrors.last_name"
                                    @update:model-value="setDetail('last_name', $event)"
                                    @blur="touchDetails('last_name')"
                                />
                                <TextField
                                    label="Username"
                                    name="username"
                                    autocomplete="username"
                                    hint="Lowercase letters, numbers and underscores."
                                    :model-value="details.username"
                                    :error="detailErrors.username"
                                    @update:model-value="setDetail('username', $event)"
                                    @blur="touchDetails('username')"
                                />
                                <TextField
                                    label="Email address"
                                    name="email"
                                    type="email"
                                    required
                                    autocomplete="email"
                                    :model-value="details.email"
                                    :error="detailErrors.email"
                                    @update:model-value="setDetail('email', $event)"
                                    @blur="touchDetails('email')"
                                />
                                <TextField
                                    v-if="emailChanged"
                                    label="Current password"
                                    name="current_password"
                                    type="password"
                                    required
                                    autocomplete="current-password"
                                    hint="Required to change your sign-in email."
                                    :model-value="details.current_password ?? ''"
                                    :error="detailErrors.current_password"
                                    @update:model-value="setDetail('current_password', $event)"
                                    @blur="touchDetails('current_password')"
                                />
                                <PhoneField
                                    label="Phone"
                                    name="phone"
                                    hint="Pick the country, then type the number. It is stored in E.164."
                                    :model-value="details.phone"
                                    :error="detailErrors.phone"
                                    @update:model-value="setDetail('phone', $event)"
                                    @blur="touchDetails('phone')"
                                />
                                <DateField
                                    label="Date of birth"
                                    name="date_of_birth"
                                    :max="todayLocalIso()"
                                    :model-value="details.date_of_birth || null"
                                    :error="detailErrors.date_of_birth"
                                    @update:model-value="setDetail('date_of_birth', $event ?? '')"
                                    @blur="touchDetails('date_of_birth')"
                                />
                                <SelectField
                                    label="Gender"
                                    name="gender"
                                    placeholder="Not specified"
                                    :options="GENDERS"
                                    :model-value="details.gender"
                                    :error="detailErrors.gender"
                                    @update:model-value="setGender"
                                    @blur="touchDetails('gender')"
                                />
                            </div>
                            <FormActions
                                submit-label="Save profile"
                                class="pt-1"
                                :loading="details.processing"
                                :disabled="details.processing"
                            />
                        </form>
                    </SettingsCard>
                </div>
            </TabsPanel>

            <TabsPanel value="address" :padded="false" keep-mounted class="pt-6">
                <SettingsCard
                    title="Address"
                    description="A verified US address with coordinates helps routing, scheduling and territory assignment."
                >
                    <template #icon><MapPin class="size-4" aria-hidden="true" /></template>
                    <form class="flex flex-col gap-5" novalidate @submit.prevent="saveAddress">
                        <FormAlert :message="addressFailure.failure.value" />
                        <FormErrorSummary
                            :errors="addressErrors"
                            :submit-attempts="addressAttempts"
                        />
                        <AddressSection
                            :values="address"
                            :errors="addressErrors"
                            :api-key="googleMapsApiKey"
                            @change="setAddress"
                            @blur="touchAddress"
                        />
                        <FormActions
                            submit-label="Save address"
                            :loading="address.processing"
                            :disabled="address.processing"
                        />
                    </form>
                </SettingsCard>
            </TabsPanel>

            <TabsPanel value="password" :padded="false" keep-mounted class="pt-6">
                <SettingsCard
                    title="Password"
                    description="Changing your password signs out other browsers on this account."
                >
                    <template #icon><KeyRound class="size-4" aria-hidden="true" /></template>
                    <form class="flex flex-col gap-5" novalidate @submit.prevent="savePassword">
                        <FormAlert :message="passwordFailure.failure.value" />
                        <PasswordSection
                            :values="password"
                            :errors="passwordErrors"
                            :submit-attempts="passwordAttempts"
                            @change="setPassword"
                            @blur="touchPassword"
                        />
                        <FormActions
                            submit-label="Update password"
                            :loading="password.processing"
                            :disabled="password.processing"
                        />
                    </form>
                </SettingsCard>
            </TabsPanel>

            <TabsPanel value="security" :padded="false" keep-mounted class="pt-6">
                <!-- Mounted on demand: the two-factor panel reads secrets. -->
                <div v-if="tab === 'security'" class="flex flex-col gap-6">
                    <PasskeySection
                        :passkeys="passkeys"
                        :supported="supported"
                        :adding="adding"
                        :removing-id="removingId"
                        :add="add"
                        :remove="remove"
                        :confirm-password="confirmPassword"
                        :confirm-with-passkey="confirmWithPasskey"
                    />
                    <SecuritySection
                        :enabled="twoFactorEnabled"
                        :confirmed="twoFactorConfirmed"
                        :passkeys-count="passkeysCount"
                        :confirm-with-passkey="passkeysCount > 0 ? confirmWithPasskey : undefined"
                    />
                </div>
            </TabsPanel>
        </Tabs>
    </div>

    <UnsavedChangesDialog :guard="guard" />
</template>
