<script setup lang="ts">
/** The fields of one version of a W-9, as filed. The taxpayer number is only ever masked. */
import { computed } from 'vue';
import NotSet from '@/Components/NotSet.vue';
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/ui/card';
import { Tag } from '@/Components/ui/tag';
import { formatDateTime, formatIsoDate } from '@/lib/date';
import {
    STATUS_LABELS,
    STATUS_VARIANTS,
    TAX_CLASSIFICATION_LABELS,
    TIN_TYPE_LABELS,
} from '@/Modules/TaxDocuments/labels';

const { form } = defineProps<{ form: Modules.TaxDocuments.Data.W9FormData }>();

const classification = computed(() => {
    if (form.tax_classification === null) {
        return null;
    }

    const base = TAX_CLASSIFICATION_LABELS[form.tax_classification];
    const code =
        form.tax_classification === 'llc'
            ? form.llc_classification
            : form.tax_classification === 'other'
              ? form.other_classification
              : null;

    return code === null || code === '' ? base : `${base} (${code})`;
});

const address = computed(() =>
    [
        form.address,
        form.address_2,
        [form.city, [form.state, form.zip_code].filter(Boolean).join(' ')]
            .filter(Boolean)
            .join(', '),
    ]
        .filter((line) => line !== null && line !== '')
        .join('\n'),
);

const sections = computed(() => [
    {
        title: 'Payee',
        rows: [
            { label: 'Name', value: form.name },
            { label: 'Business name', value: form.business_name },
            { label: 'Tax classification', value: classification.value },
            {
                label: 'Partners, owners or beneficiaries outside the U.S.',
                value:
                    form.tax_classification === null
                        ? null
                        : form.has_foreign_partners
                          ? 'Yes'
                          : 'No',
            },
            { label: 'Exempt payee code', value: form.exempt_payee_code },
            { label: 'FATCA exemption code', value: form.fatca_code },
        ],
    },
    {
        title: 'Address and requester',
        rows: [
            { label: 'Address', value: address.value, wide: true },
            { label: 'Requester name and address', value: form.requester_name_address, wide: true },
            { label: 'Account numbers', value: form.account_numbers },
        ],
    },
    {
        title: 'Taxpayer identification',
        rows: [
            {
                label: 'Type',
                value: form.tin_type === null ? null : TIN_TYPE_LABELS[form.tin_type],
            },
            { label: 'Number on file', value: form.masked_tin },
            {
                label: 'Backup withholding',
                value: form.backup_withholding ? 'Subject to it' : 'Not subject to it',
            },
        ],
    },
    {
        title: 'Signature',
        rows: [
            { label: 'Signed by', value: form.signed_by_name },
            { label: 'Signed on', value: formatIsoDate(form.signed_on) },
            { label: 'Recorded', value: formatDateTime(form.signed_at) },
            { label: 'Signed copy', value: form.has_signed_copy ? 'Stored privately' : null },
        ],
    },
]);

const TERM = 'text-surface-600 dark:text-surface-300 text-xs font-medium tracking-wide';
const VALUE = 'mt-1 text-sm break-words whitespace-pre-wrap';
</script>

<template>
    <Card
        v-for="(section, index) in sections"
        :key="section.title"
        :class="index === 0 ? undefined : 'mt-6'"
    >
        <CardHeader>
            <CardTitle class="flex flex-wrap items-center gap-2">
                {{ section.title }}
                <template v-if="index === 0">
                    <Tag :variant="STATUS_VARIANTS[form.status]">{{
                        STATUS_LABELS[form.status]
                    }}</Tag>
                    <Tag variant="outline">Version {{ form.version }}</Tag>
                </template>
            </CardTitle>
        </CardHeader>
        <CardContent>
            <dl class="grid gap-5 sm:grid-cols-2">
                <div
                    v-for="row in section.rows"
                    :key="row.label"
                    :class="row.wide ? 'sm:col-span-2' : undefined"
                >
                    <dt :class="TERM">{{ row.label }}</dt>
                    <dd :class="VALUE">
                        <template v-if="row.value">{{ row.value }}</template>
                        <NotSet v-else />
                    </dd>
                </div>
            </dl>
        </CardContent>
    </Card>
</template>
