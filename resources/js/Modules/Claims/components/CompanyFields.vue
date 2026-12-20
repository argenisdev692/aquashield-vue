<script setup lang="ts">
/**
 * Step 3: the insurance, public adjusting and mortgage companies, all through
 * one dialog, and the alliance companies with their assignment dates.
 */
import { shallowRef } from 'vue';
import { Building2, Handshake, Plus, Trash2 } from '@lucide/vue';
import DateField from '@/Components/Forms/DateField.vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import { Button } from '@/Components/ui/button';
import { Tag } from '@/Components/ui/tag';
import {
    COMPANY_KINDS,
    OUTLINE_ACCENT,
    SOFT_TAG,
    type CompanyKind,
    type Option,
} from '../definitions';
import type { Alliance, CompanyChoice } from '../schemas/claim';
import ChoiceRow from './ChoiceRow.vue';
import ClaimSection from './ClaimSection.vue';
import CompanyDialog from './CompanyDialog.vue';
import { firstErrorUnder, type ClaimFormApi } from './formApi';

const {
    form,
    errors,
    alliances,
    loading = false,
} = defineProps<{
    form: ClaimFormApi;
    errors: Partial<Record<string, string>>;
    /** The alliance catalogue. */
    alliances: Option[];
    loading?: boolean;
}>();

const picking = shallowRef<CompanyKind | null>(null);

const setRows = (rows: Alliance[]): void => {
    form.setField('alliances', rows);
};

const changeRow = (index: number, patch: Partial<Alliance>): void => {
    setRows(form.data.alliances.map((row, at) => (at === index ? { ...row, ...patch } : row)));
};

const addRow = (): void => {
    setRows([...form.data.alliances, { alliance_company_uuid: '', assignment_date: '' }]);
};

const removeRow = (index: number): void => {
    setRows(form.data.alliances.filter((_, at) => at !== index));
    form.clearErrors(['alliances']);
};

const clear = (kind: CompanyKind): void => {
    form.setField(kind.key, null);
    form.clearErrors([kind.key, `${kind.key}_uuid`]);
};

const picked = (company: CompanyChoice): void => {
    const kind = picking.value;

    if (kind !== null) {
        form.setField(kind.key, company);
        form.clearErrors([kind.key, `${kind.key}_uuid`]);
        picking.value = null;
    }
};
</script>

<template>
    <div class="flex flex-col gap-4">
        <ClaimSection
            :icon="Building2"
            title="Companies"
            description="Who insures, adjusts and holds the mortgage. Add any company that is not listed."
        >
            <template #badge>
                <Tag :class="SOFT_TAG">Optional</Tag>
            </template>
            <ChoiceRow
                v-for="kind in COMPANY_KINDS"
                :key="kind.key"
                :title="kind.label"
                :name="form.data[kind.key]?.label ?? null"
                :detail="form.data[kind.key]?.draft?.phone"
                :is-new="form.data[kind.key] !== null && form.data[kind.key]?.draft !== null"
                :error="
                    firstErrorUnder(errors, kind.key) ?? firstErrorUnder(errors, `${kind.key}_uuid`)
                "
                :field="`${kind.key}_uuid`"
                @choose="picking = kind"
                @remove="clear(kind)"
            />
        </ClaimSection>

        <ClaimSection
            :icon="Handshake"
            title="Alliance companies"
            description="Partners working the claim, and when they were assigned."
        >
            <template #badge>
                <Tag :class="SOFT_TAG">Optional</Tag>
            </template>
            <!-- Rows are added and removed at will; the chosen company is not yet unique. -->
            <div
                v-for="(row, index) in form.data.alliances"
                :key="index"
                role="group"
                :aria-label="`Alliance ${index + 1}`"
                class="grid items-start gap-3 sm:grid-cols-[minmax(0,1fr)_12rem_auto]"
            >
                <SelectField
                    :name="`alliances.${index}.alliance_company_uuid`"
                    label="Alliance company"
                    :model-value="row.alliance_company_uuid || null"
                    :options="alliances"
                    :error="form.errorFor(`alliances.${index}.alliance_company_uuid`)"
                    :placeholder="loading ? 'Loading…' : 'Choose a company'"
                    :disabled="form.disabled"
                    required
                    @update:model-value="
                        (value) => changeRow(index, { alliance_company_uuid: String(value ?? '') })
                    "
                />
                <DateField
                    :name="`alliances.${index}.assignment_date`"
                    label="Assignment date"
                    :model-value="row.assignment_date || null"
                    :error="form.errorFor(`alliances.${index}.assignment_date`)"
                    :disabled="form.disabled"
                    required
                    @update:model-value="
                        (value) => changeRow(index, { assignment_date: value ?? '' })
                    "
                />
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    class="sm:mt-6"
                    :aria-label="`Remove alliance ${index + 1}`"
                    @click="removeRow(index)"
                >
                    <Trash2 class="text-aq-danger-strong size-4" aria-hidden="true" />
                </Button>
            </div>
            <div>
                <Button type="button" variant="outline" :class="OUTLINE_ACCENT" @click="addRow">
                    <Plus class="size-4" aria-hidden="true" />
                    Add alliance company
                </Button>
            </div>
        </ClaimSection>

        <CompanyDialog
            v-if="picking !== null"
            :kind="picking"
            :current="form.data[picking.key]"
            @pick="picked"
            @close="picking = null"
        />
    </div>
</template>
