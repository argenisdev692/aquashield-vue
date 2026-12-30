<script setup lang="ts">
/** Choose the claim and its approved estimate, then fill the draft. */
import { computed, shallowRef } from 'vue';
import { Head, router } from '@inertiajs/vue3';
import AppLayout from '@/layouts/AppLayout.vue';
import Breadcrumb from '@/Components/Breadcrumb.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import SelectField from '@/Components/Forms/SelectField.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/ui/card';
import { money } from '@/Modules/Estimates/definitions';
import InvoiceClaimPicker from '@/Modules/Invoices/components/InvoiceClaimPicker.vue';
import InvoiceForm from '@/Modules/Invoices/components/InvoiceForm.vue';
import { invoiceUrl } from '@/Modules/Invoices/definitions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { claim, claimNotReady, source, today } = defineProps<{
    claim: Shared.Application.DTOs.SelectOptionData | null;
    /** A claim was asked for, but it has no approved estimate or it is not theirs. */
    claimNotReady: boolean;
    source: Modules.Invoices.Data.InvoiceSourceData | null;
    today: string;
}>();

// The old draft is still on screen while another claim or estimate loads: it takes no input.
const switching = shallowRef(false);

const choose = (claimUuid: string, estimate?: string): void => {
    const query = new URLSearchParams({
        claim: claimUuid,
        ...(estimate !== undefined && { estimate }),
    });

    router.visit(invoiceUrl(undefined, `/create?${query}`), {
        onStart: () => {
            switching.value = true;
        },
        onFinish: () => {
            switching.value = false;
        },
    });
};

const estimates = computed(() =>
    (source?.estimates ?? []).map((estimate) => ({
        value: estimate.uuid,
        label: `${estimate.number} · ${money(estimate.total)}`,
    })),
);

const chooseEstimate = (value: unknown): void => {
    if (source !== null && typeof value === 'string' && value !== source.estimate_uuid) {
        choose(source.claim_uuid, value);
    }
};
</script>

<template>
    <Head title="New invoice" />
    <Breadcrumb :trail="[{ label: 'Invoices', href: invoiceUrl() }, { label: 'New invoice' }]" />
    <PageHeader title="New invoice" />

    <div class="mt-6 flex flex-col gap-4">
        <FormAlert
            :message="
                claimNotReady
                    ? 'That claim cannot be invoiced yet: approve one of its estimates first, or choose another claim.'
                    : null
            "
        />

        <Card>
            <CardHeader>
                <CardTitle>What is billed</CardTitle>
            </CardHeader>
            <CardContent class="grid gap-5 lg:grid-cols-2">
                <InvoiceClaimPicker :claim="claim" :disabled="switching" @choose="choose($event)" />
                <SelectField
                    v-if="source !== null"
                    name="estimate_uuid"
                    label="Approved estimate"
                    required
                    :options="estimates"
                    :model-value="source.estimate_uuid"
                    :disabled="switching"
                    @update:model-value="chooseEstimate"
                />
            </CardContent>
        </Card>

        <p role="status" class="text-sm empty:hidden">
            {{ switching ? 'Loading the estimate…' : '' }}
        </p>

        <!-- Keyed: another claim or estimate must never inherit this draft. -->
        <div v-if="source !== null" :inert="switching" :aria-busy="switching || undefined">
            <InvoiceForm
                :key="`${source.claim_uuid}:${source.estimate_uuid}`"
                :subject="{ source, today }"
            />
        </div>
    </div>
</template>
