<script setup lang="ts">
/** The public profile links. Empty means "not published". */
import { Link2, Share2 } from '@lucide/vue';
import FormSection from '@/Components/Forms/FormSection.vue';
import TextField from '@/Components/Forms/TextField.vue';
import type { FormErrorMap } from '@/lib/forms';
import type { CompanyProfileForm } from '@/Modules/CompanyData/schemas/companyProfile';

const { values, errors, readOnly } = defineProps<{
    values: CompanyProfileForm;
    errors: FormErrorMap;
    readOnly: boolean;
}>();

const URL_HINT = 'Full URL, including https://. Leave empty to hide the network.';

const emit = defineEmits<{
    change: [patch: Partial<CompanyProfileForm>];
    blur: [field: keyof CompanyProfileForm];
}>();

const SOCIAL_FIELDS: readonly {
    field: keyof CompanyProfileForm;
    label: string;
    placeholder: string;
}[] = [
    { field: 'facebook_link', label: 'Facebook', placeholder: 'https://facebook.com/aquashield' },
    {
        field: 'instagram_link',
        label: 'Instagram',
        placeholder: 'https://instagram.com/aquashield',
    },
    {
        field: 'linkedin_link',
        label: 'LinkedIn',
        placeholder: 'https://linkedin.com/company/aquashield',
    },
    { field: 'twitter_link', label: 'X / Twitter', placeholder: 'https://x.com/aquashield' },
    { field: 'tiktok_link', label: 'TikTok', placeholder: 'https://tiktok.com/@aquashield' },
];
</script>

<template>
    <div class="flex flex-col gap-6">
        <FormSection
            title="Social profiles"
            description="Links shown on the public company profile and email footers."
        >
            <template #icon><Share2 class="size-4" /></template>
            <TextField
                v-for="item in SOCIAL_FIELDS"
                :key="item.field"
                :label="item.label"
                :name="item.field"
                type="url"
                :hint="URL_HINT"
                :placeholder="item.placeholder"
                autocomplete="url"
                inputmode="url"
                :disabled="readOnly"
                :model-value="values[item.field]"
                :error="errors[item.field]"
                @update:model-value="emit('change', { [item.field]: $event })"
                @blur="emit('blur', item.field)"
            />
        </FormSection>

        <div
            class="border-aq-shell-line bg-surface-50/70 text-surface-600 dark:bg-surface-950/30 dark:text-surface-300 flex items-start gap-2 rounded-lg border px-3 py-2.5 text-xs"
        >
            <Link2 class="text-aq-accent mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <p>
                These are profile links, not embeds. The public site renders them as plain anchors,
                so a wrong handle is visible immediately.
            </p>
        </div>
    </div>
</template>
