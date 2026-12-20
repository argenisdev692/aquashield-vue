<script setup lang="ts">
/**
 * Step 6: everything that will be sent, one card per step, each with an Edit
 * button that goes back to that step.
 */
import { computed, type Component } from 'vue';
import { Building2, Droplet, FileText, House, UserRound } from '@lucide/vue';
import CheckboxField from '@/Components/Forms/CheckboxField.vue';
import { formatPhoneDisplay } from '@/lib/phone';
import {
    ALREADY_ON_PROPERTY,
    COMPANY_KINDS,
    day,
    SIGNER_ROLES,
    type Option,
    type StepId,
} from '../definitions';
import { filledSigners, type ClaimFormValues, type PersonChoice } from '../schemas/claim';
import type { ClaimFormApi } from './formApi';
import ReviewCard from './ReviewCard.vue';

export interface ReviewCatalogs {
    statuses: Option[];
    damageTypes: Option[];
    causes: Option[];
    alliances: Option[];
}

const { form, catalogs } = defineProps<{ form: ClaimFormApi; catalogs: ReviewCatalogs }>();
const emit = defineEmits<{ edit: [step: StepId] }>();

const labelOf = (options: Option[], value: string): string =>
    options.find((option) => option.value === value)?.label ?? '';

const person = (choice: PersonChoice | null): string => {
    if (choice === null) {
        return '';
    }

    return choice.draft === null
        ? choice.label
        : `${choice.label} (new) · ${choice.draft.email} · ${formatPhoneDisplay(choice.draft.cell_phone, 'US')}`;
};

const propertyLine = (values: ClaimFormValues): string => {
    if (values.property_mode === 'existing') {
        return values.property_label;
    }

    const { address, address_2, city, state, zip_code } = values.new_property;

    return [address, address_2, city, [state, zip_code].filter(Boolean).join(' ')]
        .filter(Boolean)
        .join(', ');
};

interface Card {
    step: StepId;
    icon: Component;
    title: string;
    rows: ReadonlyArray<readonly [string, string]>;
}

const cards = computed<Card[]>(() => {
    const { data } = form;
    const signers = filledSigners(data);
    const role: ReadonlyArray<readonly [string, string]> =
        data.property_mode === 'existing' && data.customer_role !== ALREADY_ON_PROPERTY
            ? [
                  [
                      "Customer's role",
                      SIGNER_ROLES.find((entry) => entry.value === data.customer_role)?.label ?? '',
                  ],
              ]
            : [];

    return [
        {
            step: 'customer',
            icon: UserRound,
            title: 'Customer',
            rows: [
                ['Customer', person(data.claimant)],
                ...SIGNER_ROLES.map((entry): [string, string] => [
                    entry.label,
                    person(signers.find((signer) => signer.role === entry.value)?.person ?? null),
                ]),
            ],
        },
        {
            step: 'property',
            icon: House,
            title: 'Property',
            rows: [
                ['Address', propertyLine(data)],
                ['Number of floors', data.number_of_floors],
                ...role,
            ],
        },
        {
            step: 'companies',
            icon: Building2,
            title: 'Companies',
            rows: [
                ...COMPANY_KINDS.map((kind): [string, string] => [
                    kind.label,
                    data[kind.key]?.label ?? '',
                ]),
                [
                    'Alliance companies',
                    data.alliances
                        .map(
                            (row) =>
                                `${labelOf(catalogs.alliances, row.alliance_company_uuid)} (${day(row.assignment_date)})`,
                        )
                        .join('\n'),
                ],
            ],
        },
        {
            step: 'details',
            icon: FileText,
            title: 'Claim details',
            rows: [
                ['Claim number', data.claim_internal_id || 'Assigned on submit'],
                ['Insurer claim number', data.claim_number],
                ['Policy number', data.policy_number],
                ['Status', labelOf(catalogs.statuses, data.claim_status_uuid)],
                ['Damage type', labelOf(catalogs.damageTypes, data.type_damage_uuid)],
                ['Date of loss', day(data.date_of_loss)],
                ['Claim date', day(data.claim_date)],
                ['Work date', day(data.work_date)],
                ['Referred by', data.user_ref_by_label || 'You'],
            ],
        },
        {
            step: 'damage',
            icon: Droplet,
            title: 'Damage',
            rows: [
                [
                    'Causes of loss',
                    data.cause_of_loss_uuids
                        .map((uuid) => labelOf(catalogs.causes, uuid))
                        .join(', '),
                ],
                ['Description of loss', data.description_of_loss],
                ['Damage description', data.damage_description],
                ['Scope of work', data.scope_of_work],
            ],
        },
    ];
});
</script>

<template>
    <div class="flex flex-col gap-4">
        <ReviewCard
            v-for="card in cards"
            :key="card.step"
            :icon="card.icon"
            :title="card.title"
            :rows="card.rows"
            @edit="emit('edit', card.step)"
        />

        <CheckboxField
            name="customer_reviewed"
            label="The customer has reviewed this information"
            :model-value="form.data.customer_reviewed"
            :disabled="form.disabled"
            @update:model-value="(checked) => form.setField('customer_reviewed', checked)"
        />
    </div>
</template>
