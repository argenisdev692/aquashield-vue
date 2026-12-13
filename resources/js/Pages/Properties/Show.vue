<script setup lang="ts">
/** The property file: where it is and the people linked to it. */
import { computed } from 'vue';
import { Head, Link, usePage } from '@inertiajs/vue3';
import { ArrowLeft, Navigation, Pencil, RotateCcw, Trash2 } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/ui/card';
import { Tag } from '@/Components/ui/tag';
import { formatDateTime } from '@/lib/date';
import DetailItem from '@/Modules/Customers/components/DetailItem.vue';
import LinkedRecords, { type LinkedRecord } from '@/Modules/Customers/components/LinkedRecords.vue';
import { useRecordActions } from '@/Modules/Customers/composables/useRecordActions';
import { directionsHref } from '@/Modules/Customers/contact';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { property, roles, canUpdate, canDelete, canRestore, canLinkCustomers } = defineProps<{
    property: Modules.Customers.Data.PropertyDetailData;
    roles: Shared.Application.DTOs.SelectOptionData[];
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
    canLinkCustomers: boolean;
}>();

const page = usePage<{ authPermissions?: string[] }>();
const record = computed(() => property.data);
const street = computed(() =>
    [record.value.address, record.value.address2].filter(Boolean).join(', '),
);
const locality = computed(
    () => `${record.value.city}, ${record.value.state} ${record.value.zip_code}`,
);

const customers = computed<LinkedRecord[]>(() => {
    const canView = page.props.authPermissions?.includes('VIEW_CUSTOMER') ?? false;

    return record.value.customers.map((customer) => ({
        uuid: customer.uuid,
        title: customer.full_name,
        detail: null,
        role: customer.role,
        href: canView ? `/customers/${customer.uuid}` : null,
    }));
});

/* A property has one owner, so the next person is offered the other role. */
const defaultRole = computed(() =>
    record.value.customers.some((customer) => customer.role === 'owner') ? 'co_owner' : 'owner',
);

/* The link is stored on the customer, whichever side it is made from. */
const linkUrl = (customer: string): string =>
    `/customers/${customer}/properties/${record.value.uuid}`;

const {
    writing,
    writeError,
    pendingDelete,
    deletePending,
    deleteError,
    askDelete,
    cancelDelete,
    confirmDelete,
    restore,
} = useRecordActions('/properties', 'property');
</script>

<template>
    <Head :title="`${street} · Property`" />
    <Link
        href="/properties"
        class="text-surface-600 hover:text-aq-accent-text dark:text-surface-300 mb-3 inline-flex items-center gap-1 text-sm transition-colors duration-150 motion-reduce:transition-none"
    >
        <ArrowLeft class="size-4" aria-hidden="true" />
        Properties
    </Link>

    <PageHeader :title="street" :subtitle="locality">
        <template #actions>
            <Button as-child variant="outline">
                <a :href="directionsHref(record)" target="_blank" rel="noopener noreferrer">
                    <Navigation class="size-4" aria-hidden="true" />
                    Directions
                    <span class="sr-only">(opens Google Maps in a new tab)</span>
                </a>
            </Button>
            <Button v-if="canUpdate" as-child>
                <Link :href="`/properties/${record.uuid}/edit`">
                    <Pencil class="size-4" aria-hidden="true" />
                    Edit
                </Link>
            </Button>
            <Button
                v-if="canRestore"
                variant="outline"
                :disabled="writing"
                @click="restore(record.uuid)"
            >
                <RotateCcw class="size-4" aria-hidden="true" />
                Restore
            </Button>
            <Button
                v-if="canDelete"
                variant="outline"
                class="text-aq-danger-strong"
                @click="askDelete({ uuid: record.uuid, name: record.full_address })"
            >
                <Trash2 class="size-4" aria-hidden="true" />
                Delete
            </Button>
        </template>
    </PageHeader>

    <div v-if="record.deleted_at" class="mt-3">
        <Tag variant="destructive">Deleted</Tag>
    </div>
    <FormAlert class="mt-4" :message="writeError" />

    <div class="mt-6 grid items-start gap-4 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <Card>
            <CardHeader>
                <CardTitle>Location</CardTitle>
            </CardHeader>
            <CardContent>
                <dl class="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                    <DetailItem label="Address" :value="record.full_address" />
                    <DetailItem label="Country" :value="record.country" />
                    <DetailItem
                        label="Coordinates"
                        :value="
                            record.latitude === null || record.longitude === null
                                ? null
                                : `${record.latitude}, ${record.longitude}`
                        "
                    />
                    <DetailItem label="Added by" :value="record.created_by" />
                    <DetailItem label="Added on" :value="formatDateTime(record.created_at)" />
                </dl>
            </CardContent>
        </Card>

        <LinkedRecords
            heading="People"
            noun="customer"
            :records="customers"
            :roles="roles"
            :can-link="canLinkCustomers"
            :can-unlink="canLinkCustomers"
            :options-url="`/properties/${record.uuid}/customer-options`"
            :link-url="linkUrl"
            :default-role="defaultRole"
            search-label="Search by name, email or phone"
            empty-text="No customer is linked to this property yet."
        />
    </div>

    <CrudDialog
        :open="pendingDelete !== null"
        title="Delete property?"
        description="The record is soft-deleted and can be restored later. Its customers stay on file."
        confirm-label="Delete"
        confirm-variant="destructive"
        :loading="deletePending"
        :error="deleteError"
        @update:open="(open) => !open && cancelDelete()"
        @confirm="confirmDelete"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">{{ pendingDelete?.name }}</p>
    </CrudDialog>
</template>
