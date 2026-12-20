<script setup lang="ts">
/** The payees of tax forms on the shared table kit. The URL owns the table state. */
import { computed, shallowRef } from 'vue';
import { Head, Link } from '@inertiajs/vue3';
import { Eye, Plus } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import CrudFilters from '@/Components/DataTable/CrudFilters.vue';
import DataTableKit from '@/Components/DataTable/DataTableKit.vue';
import DataTableRowActions, {
    type DataTableRowAction,
} from '@/Components/DataTable/DataTableRowActions.vue';
import NotSet from '@/Components/NotSet.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Tag } from '@/Components/ui/tag';
import { formatIsoDate } from '@/lib/date';
import { useStableRowActions } from '@/lib/row-actions';
import type { CrudFilterDef } from '@/lib/crud-filters';
import { useCrudTable } from '@/lib/crud-table';
import type { SimpleColumn } from '@/lib/data-table';
import { tableErrorFrom } from '@/lib/table';
import PayeeDialog from '@/Modules/TaxDocuments/components/PayeeDialog.vue';
import {
    enumOptions,
    PAYEE_KIND_LABELS,
    STATUS_LABELS,
    STATUS_VARIANTS,
} from '@/Modules/TaxDocuments/labels';

defineOptions({ layout: AppLayout, inheritAttrs: false });

type Payee = Modules.TaxDocuments.Data.TaxPayeeSummaryData;

const {
    payees,
    filters,
    canCreate,
    canView,
    errors = undefined,
} = defineProps<{
    payees: Modules.TaxDocuments.Data.TaxPayeeCollectionData;
    filters: Modules.TaxDocuments.Data.TaxPayeeFilterData;
    canCreate: boolean;
    canView: boolean;
    /** Inertia's shared validation bag for a malformed table URL. */
    errors?: Record<string, string>;
}>();

const MUTED = 'text-surface-600 dark:text-surface-300';

/* The server orders by name, so no column sorts. */
const columns: SimpleColumn<Payee>[] = [
    {
        accessorKey: 'display_name',
        header: 'Payee',
        hidable: false,
        sortable: false,
        className: 'min-w-56',
    },
    { accessorKey: 'kind', header: 'Kind', sortable: false, width: 'w-32', hideBelow: 'sm' },
    {
        accessorKey: 'current_form',
        header: 'Form in force',
        sortable: false,
        hideBelow: 'md',
        className: MUTED,
    },
];

const filterDefs: CrudFilterDef[] = [
    {
        key: 'kind',
        label: 'Kind',
        type: 'select',
        placeholder: 'Any kind',
        options: enumOptions(PAYEE_KIND_LABELS),
    },
];

const { state, pending, error, activeFilterCount, hasActiveFilters, setFilters, reset, kitProps } =
    useCrudTable({
        endpoint: '/tax-payees',
        defaults: { perPage: filters.per_page, sort: null },
    });

const subtitle = computed(
    () =>
        `${payees.total} ${payees.total === 1 ? 'payee matches' : 'payees match'} the current view.`,
);

const creating = shallowRef(false);

const actionsFor = (row: Payee): DataTableRowAction[] =>
    canView ? [{ label: 'View', icon: Eye, href: `/tax-payees/${row.uuid}` }] : [];

const actionsOf = useStableRowActions(() => payees.data, actionsFor);

const NAME_LINK =
    'text-surface-900 hover:text-aq-accent-text focus-visible:outline-aq-focus dark:text-surface-0 rounded-sm font-medium underline-offset-2 transition-colors duration-150 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none';
</script>

<template>
    <Head title="Tax documents" />
    <PageHeader title="Tax documents" :subtitle="subtitle" />

    <DataTableKit
        class="mt-4"
        v-bind="kitProps"
        :columns="columns"
        :data="payees.data"
        :total="payees.total"
        :page="payees.current_page"
        :per-page="payees.per_page"
        :loading="pending"
        :action-error="error ?? tableErrorFrom(errors) ?? errors?.kind ?? null"
        title="All payees"
        description="Whoever AquaShield holds a W-9 for: itself, vendors and individuals."
        search-placeholder="Search payees…"
        :filter-count="activeFilterCount"
        :has-active-filters="hasActiveFilters"
        :export-formats="[]"
        :empty-title="hasActiveFilters ? 'No payees match your filters' : 'No payees yet'"
        :empty-description="
            hasActiveFilters ? 'Try another search or remove a filter.' : 'Create the first payee.'
        "
    >
        <template v-if="canCreate" #actions>
            <Button class="h-9" @click="creating = true">
                <Plus class="size-4" aria-hidden="true" />
                Add payee
            </Button>
        </template>
        <template #filters>
            <CrudFilters
                :defs="filterDefs"
                :state="state"
                :disabled="pending"
                @change="setFilters"
            />
        </template>
        <template #cell-display_name="{ row }">
            <Link v-if="canView" :href="`/tax-payees/${row.uuid}`" :class="NAME_LINK">
                {{ row.display_name }}
            </Link>
            <span v-else class="text-surface-900 dark:text-surface-0 font-medium">
                {{ row.display_name }}
            </span>
        </template>
        <template #cell-kind="{ row }">
            <Tag variant="outline">{{ PAYEE_KIND_LABELS[row.kind] }}</Tag>
        </template>
        <template #cell-current_form="{ row }">
            <span v-if="row.current_form" class="flex flex-wrap items-center gap-2">
                <Tag :variant="STATUS_VARIANTS[row.current_form.status]">
                    {{ STATUS_LABELS[row.current_form.status] }}
                </Tag>
                <span>Version {{ row.current_form.version }}</span>
                <span v-if="row.current_form.signed_on">
                    · {{ formatIsoDate(row.current_form.signed_on) }}
                </span>
            </span>
            <NotSet v-else />
        </template>
        <template #rowActions="{ row }">
            <DataTableRowActions
                :label="`Actions for ${row.display_name}`"
                :actions="actionsOf(row)"
            />
        </template>
        <template v-if="hasActiveFilters" #emptyAction>
            <Button variant="outline" size="lg" @click="reset">Clear all filters</Button>
        </template>
    </DataTableKit>

    <PayeeDialog v-if="creating" @close="creating = false" />
</template>
