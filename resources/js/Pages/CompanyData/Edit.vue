<script setup lang="ts">
/**
 * The company profile as a tabbed sheet. One Inertia form owns every text
 * field and the panels stay mounted, so switching sections never drops a draft.
 * Brand assets upload immediately through the module composable.
 */
import { computed, nextTick, shallowRef } from 'vue';
import { Head } from '@inertiajs/vue3';
import { Building2, Image as ImageIcon, Landmark, Lock, MapPin, Share2 } from '@lucide/vue';
import { useEventListener } from '@vueuse/core';
import AppLayout from '@/layouts/AppLayout.vue';
import AppButton from '@/Components/Forms/AppButton.vue';
import FormErrorSummary from '@/Components/Forms/FormErrorSummary.vue';
import UnsavedChangesDialog from '@/Components/Forms/UnsavedChangesDialog.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Tabs, TabsList, TabsPanel, TabsTab } from '@/Components/ui/tabs';
import { focusFieldByName, useUnsavedChangesWarning, useZodForm } from '@/lib/forms';
import { useNavigationGuard } from '@/lib/leave-guard';
import { useCompanyAssets } from '@/Modules/CompanyData/composables/useCompanyAssets';
import {
    companyProfileSchema,
    toCompanyProfileForm,
} from '@/Modules/CompanyData/schemas/companyProfile';
import CompanyAddressPanel from './components/CompanyAddressPanel.vue';
import CompanyBillingPanel from './components/CompanyBillingPanel.vue';
import CompanyBrandingPanel from './components/CompanyBrandingPanel.vue';
import CompanyDetailsPanel from './components/CompanyDetailsPanel.vue';
import CompanyHeader from './components/CompanyHeader.vue';
import CompanySocialPanel from './components/CompanySocialPanel.vue';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const {
    company,
    assets: initialAssets,
    canUpdate,
} = defineProps<{
    company: Modules.CompanyData.Data.CompanyDataDto;
    assets: Modules.CompanyData.Data.CompanyAssetsDto;
    canUpdate: boolean;
    googleMapsApiKey: string;
}>();

const TABS = [
    { value: 'details', label: 'Details', icon: Building2 },
    { value: 'address', label: 'Address', icon: MapPin },
    { value: 'billing', label: 'Billing', icon: Landmark },
    { value: 'social', label: 'Social', icon: Share2 },
    { value: 'branding', label: 'Branding', icon: ImageIcon },
] as const;

type TabValue = (typeof TABS)[number]['value'];

const isTabValue = (value: string): value is TabValue => TABS.some((tab) => tab.value === value);

const tabFromHash = (): TabValue => {
    const raw = window.location.hash.replace('#', '');

    return isTabValue(raw) ? raw : 'details';
};

/** Which tab owns a field, so an error in a hidden panel can be reached. */
const FIELDS_BY_TAB: Readonly<Record<TabValue, Readonly<Record<string, string>>>> = {
    details: {
        name: 'Contact name',
        company_name: 'Legal company name',
        email: 'Contact email',
        phone: 'Phone',
        website: 'Website',
        description: 'Description',
    },
    address: {
        address: 'Street address',
        address_2: 'Address line 2',
        zip_code: 'ZIP code',
        city: 'City',
        state: 'State',
        country: 'Country',
        country_code: 'Country code',
        latitude: 'Latitude',
        longitude: 'Longitude',
    },
    billing: {
        nif_nipc: 'NIF / NIPC',
        nie: 'NIE',
        bank_beneficiary: 'Beneficiary',
        bank_iban: 'IBAN',
        bank_bic: 'BIC / SWIFT',
        bank_name: 'Bank name',
        invoice_notes: 'Invoice notes',
    },
    social: {
        facebook_link: 'Facebook',
        instagram_link: 'Instagram',
        linkedin_link: 'LinkedIn',
        twitter_link: 'X / Twitter',
        tiktok_link: 'TikTok',
    },
    branding: {},
};

const fieldLabels: Record<string, string> = Object.assign({}, ...Object.values(FIELDS_BY_TAB));

const tab = shallowRef<string>(tabFromHash());

useEventListener(window, 'hashchange', () => {
    tab.value = tabFromHash();
});

const changeTab = (next: string | undefined): void => {
    if (next === undefined || !isTabValue(next)) {
        return;
    }

    tab.value = next;
    window.history.replaceState(
        window.history.state,
        '',
        `${window.location.pathname}${window.location.search}#${next}`,
    );
};

/* Show the owning panel first: focusing a hidden control does nothing. */
const focusField = async (field: string): Promise<void> => {
    tab.value = TABS.find(({ value }) => field in FIELDS_BY_TAB[value])?.value ?? 'details';
    await nextTick();
    focusFieldByName(field);
};

const { form, errors, submit, submitAttempts, touch, setFields } = useZodForm({
    initial: toCompanyProfileForm(company),
    schema: companyProfileSchema,
});

/* The page owns the assets so the header and the branding tab agree. */
const { assets, pending, error, upload, remove } = useCompanyAssets(() => initialAssets);

useUnsavedChangesWarning(() => form.isDirty);
const guard = useNavigationGuard(() => form.isDirty);

const status = computed(() => {
    if (form.processing) {
        return 'Saving changes…';
    }

    return form.isDirty ? 'Unsaved changes' : 'All changes saved';
});

const onSubmit = (): void => {
    submit(() => form.put('/company-data', { preserveScroll: true, preserveState: 'errors' }));
};

const PANEL_CLASS =
    'border-aq-shell-line bg-surface-0 dark:bg-surface-900 rounded-2xl border p-5 shadow-sm sm:p-6';
</script>

<template>
    <Head title="Company profile" />

    <div class="mx-auto w-full max-w-6xl space-y-6">
        <PageHeader title="Company profile" />

        <CompanyHeader :company="company" :assets="assets" :can-update="canUpdate" />

        <div
            v-if="!canUpdate"
            role="status"
            class="border-aq-warning/40 bg-aq-warning/10 text-surface-800 dark:text-surface-100 flex items-start gap-2 rounded-xl border px-4 py-3 text-sm"
        >
            <Lock class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p>
                <span class="font-medium">View-only access.</span> Company details and brand assets
                are managed by users with the Company update permission. Every section stays
                available for reading.
            </p>
        </div>

        <form
            class="flex flex-col gap-6"
            novalidate
            :inert="form.processing"
            @submit.prevent="onSubmit"
        >
            <FormErrorSummary
                :errors="errors"
                :labels="fieldLabels"
                :on-field-focus="focusField"
                :submit-attempts="submitAttempts"
            />

            <Tabs :model-value="tab" @update:model-value="changeTab">
                <TabsList
                    aria-label="Company profile sections"
                    class="border-aq-shell-line bg-surface-0 dark:bg-surface-900 rounded-xl border px-1"
                >
                    <TabsTab v-for="item in TABS" :key="item.value" :value="item.value">
                        <component :is="item.icon" class="size-3.5" aria-hidden="true" />
                        {{ item.label }}
                    </TabsTab>
                </TabsList>

                <TabsPanel value="details" :padded="false" keep-mounted class="pt-6">
                    <div :class="PANEL_CLASS">
                        <CompanyDetailsPanel
                            :values="form"
                            :errors="errors"
                            :read-only="!canUpdate"
                            @change="setFields"
                            @blur="touch"
                        />
                    </div>
                </TabsPanel>
                <TabsPanel value="address" :padded="false" keep-mounted class="pt-6">
                    <div :class="PANEL_CLASS">
                        <CompanyAddressPanel
                            :values="form"
                            :errors="errors"
                            :api-key="googleMapsApiKey"
                            :can-update="canUpdate"
                            @change="setFields"
                            @blur="touch"
                        />
                    </div>
                </TabsPanel>
                <TabsPanel value="billing" :padded="false" keep-mounted class="pt-6">
                    <div :class="PANEL_CLASS">
                        <CompanyBillingPanel
                            :values="form"
                            :errors="errors"
                            :read-only="!canUpdate"
                            @change="setFields"
                            @blur="touch"
                        />
                    </div>
                </TabsPanel>
                <TabsPanel value="social" :padded="false" keep-mounted class="pt-6">
                    <div :class="PANEL_CLASS">
                        <CompanySocialPanel
                            :values="form"
                            :errors="errors"
                            :read-only="!canUpdate"
                            @change="setFields"
                            @blur="touch"
                        />
                    </div>
                </TabsPanel>
                <TabsPanel value="branding" :padded="false" keep-mounted class="pt-6">
                    <div :class="PANEL_CLASS">
                        <CompanyBrandingPanel
                            :assets="assets"
                            :pending="pending"
                            :error="error"
                            :upload="upload"
                            :remove="remove"
                            :can-update="canUpdate"
                            :disabled="form.processing"
                        />
                    </div>
                </TabsPanel>
            </Tabs>

            <!-- `z-[70]` keeps the bar above the shell's cursor orb. -->
            <div
                v-if="canUpdate"
                class="border-aq-shell-line bg-surface-0/95 dark:bg-surface-900/95 sticky bottom-0 z-[70] flex flex-col gap-3 rounded-2xl border px-4 py-3 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:justify-between"
            >
                <p
                    aria-live="polite"
                    class="text-surface-600 dark:text-surface-300 flex items-center gap-2 text-sm"
                >
                    <span
                        class="size-2 rounded-full"
                        :class="form.isDirty ? 'bg-aq-warning' : 'bg-aq-success'"
                        aria-hidden="true"
                    />
                    {{ status }}
                </p>
                <div class="flex flex-col gap-2 sm:flex-row">
                    <Button
                        variant="outline"
                        :disabled="!form.isDirty || form.processing"
                        @click="form.reset()"
                    >
                        Discard
                    </Button>
                    <AppButton
                        type="submit"
                        :loading="form.processing"
                        :disabled="!form.isDirty || pending !== null"
                    >
                        Save changes
                    </AppButton>
                </div>
            </div>
        </form>

        <UnsavedChangesDialog :guard="guard" />
    </div>
</template>
