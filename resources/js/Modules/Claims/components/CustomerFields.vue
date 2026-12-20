<script setup lang="ts">
/**
 * Step 1: the claimant, and the co-owner and additional signer beside them. The
 * same places and dialog flow as a new property.
 */
import { computed, shallowRef } from 'vue';
import { Users } from '@lucide/vue';
import { Tag } from '@/Components/ui/tag';
import { formatPhoneDisplay } from '@/lib/phone';
import { SIGNER_ROLES, SOFT_TAG } from '../definitions';
import { filledSigners, type PersonChoice } from '../schemas/claim';
import ChoiceRow from './ChoiceRow.vue';
import ClaimSection from './ClaimSection.vue';
import type { ClaimFormApi } from './formApi';
import PersonDialog from './PersonDialog.vue';

type Place = 'claimant' | 'co_owner' | 'additional_signer';

const PLACE_TITLES: Record<Place, string> = {
    claimant: 'Customer',
    co_owner: 'Co-owner',
    additional_signer: 'Additional signer',
};

const PERSON_FIELDS = [
    'customer_uuid',
    'customer',
    'customer.email',
    'customer.cell_phone',
    'customer.first_name',
    'customer.last_name',
];

/* An update changes only the claimant, to an existing customer. */
const { form, editing = false } = defineProps<{ form: ClaimFormApi; editing?: boolean }>();

const picking = shallowRef<Place | null>(null);
const signers = computed(() => filledSigners(form.data));
const places: Place[] = ['claimant', 'co_owner', 'additional_signer'];

const takenElsewhere = (place: Place): string[] =>
    places.flatMap((other) => {
        const uuid = form.data[other]?.uuid ?? '';

        return other === place || uuid === '' ? [] : [uuid];
    });

/* The server numbers signers by their position in the request. */
const errorOf = (place: Place): string | undefined => {
    if (place === 'claimant') {
        return PERSON_FIELDS.map((field) => form.errorFor(field)).find(
            (message) => message !== undefined,
        );
    }

    const role = SIGNER_ROLES.find((signer) => signer.key === place)?.value;
    const index = signers.value.findIndex((signer) => signer.role === role);

    return index === -1
        ? undefined
        : [...PERSON_FIELDS, 'role']
              .map((field) => form.errorFor(`signers.${index}.${field}`))
              .find((message) => message !== undefined);
};

const contactLine = (person: PersonChoice | null): string =>
    person === null || person.draft === null
        ? ''
        : `${person.draft.email} · ${formatPhoneDisplay(person.draft.cell_phone, 'US')}`;

const put = (place: Place, person: PersonChoice | null): void => {
    form.setField(place, person);
    form.clearErrors(['customer', 'customer_uuid', 'signers']);
};

const picked = (person: PersonChoice): void => {
    if (picking.value !== null) {
        put(picking.value, person);
        picking.value = null;
    }
};
</script>

<template>
    <div class="flex flex-col gap-4">
        <ClaimSection
            :icon="Users"
            title="Customer information"
            description="Select an existing customer or add a new one."
        >
            <ChoiceRow
                :title="PLACE_TITLES.claimant"
                required
                :name="form.data.claimant?.label ?? null"
                :detail="contactLine(form.data.claimant)"
                :is-new="form.data.claimant !== null && form.data.claimant.draft !== null"
                :error="errorOf('claimant')"
                field="customer_uuid"
                :removable="!editing"
                @choose="picking = 'claimant'"
                @remove="put('claimant', null)"
            />
        </ClaimSection>

        <ClaimSection
            v-if="!editing"
            :icon="Users"
            title="Additional signers"
            description="Add a co-owner or an additional signer who should appear on the agreement."
        >
            <template #badge>
                <Tag :class="SOFT_TAG">Optional</Tag>
            </template>
            <ChoiceRow
                v-for="place in ['co_owner', 'additional_signer'] as const"
                :key="place"
                :title="PLACE_TITLES[place]"
                :name="form.data[place]?.label ?? null"
                :detail="contactLine(form.data[place])"
                :is-new="form.data[place] !== null && form.data[place]?.draft !== null"
                :error="errorOf(place)"
                :field="place"
                @choose="picking = place"
                @remove="put(place, null)"
            />
        </ClaimSection>

        <PersonDialog
            v-if="picking !== null"
            :title="`Choose ${PLACE_TITLES[picking].toLowerCase()}`"
            :current="form.data[picking]"
            :excluded="takenElsewhere(picking)"
            :allow-new="!editing"
            @pick="picked"
            @close="picking = null"
        />
    </div>
</template>
