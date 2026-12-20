<script setup lang="ts">
/** The property file: where it is and who signs for it. */
import { computed, shallowRef } from 'vue';
import { Head, Link } from '@inertiajs/vue3';
import { ArrowLeft, ExternalLink, Pencil, RotateCcw, Trash2 } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/ui/card';
import { Tag } from '@/Components/ui/tag';
import { formatDateTime } from '@/lib/date';
import DetailItem from '@/Modules/Customers/components/DetailItem.vue';
import SignersCard from '@/Modules/Customers/components/SignersCard.vue';
import { useRecordActions } from '@/lib/record-actions';
import { cityLine, directionsHref, fullAddress, streetLine } from '@/Modules/Customers/contact';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { property, canUpdate, canDelete, canRestore, canOpenCustomer, canCreateCustomer } =
    defineProps<{
        property: Modules.Customers.Data.PropertyDetailData;
        canUpdate: boolean;
        canDelete: boolean;
        canRestore: boolean;
        canOpenCustomer: boolean;
        canCreateCustomer: boolean;
    }>();

const record = computed(() => property.data);
const street = computed(() => streetLine(record.value));
const locality = computed(() => cityLine(record.value));
const address = computed(() => fullAddress(record.value));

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
const savingSigners = shallowRef(false);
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
                    <ExternalLink class="size-4" aria-hidden="true" />
                    Open in Google Maps
                    <span class="sr-only">(opens in a new tab)</span>
                </a>
            </Button>
            <Button v-if="canUpdate" as-child>
                <Link :href="`/properties/${record.uuid}/edit`">
                    <Pencil class="size-4" aria-hidden="true" />
                    Edit address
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
                :disabled="savingSigners"
                @click="askDelete({ uuid: record.uuid, name: address })"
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

    <!-- Related records first; the details sit beside them on a wide screen. -->
    <div class="mt-6 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,20rem)]">
        <SignersCard
            :property-uuid="record.uuid"
            :signers="property.customers"
            :can-manage="canUpdate"
            :can-open-customer="canOpenCustomer"
            :can-create-customer="canCreateCustomer"
            v-model:pending="savingSigners"
        />

        <Card>
            <CardHeader>
                <CardTitle>Address details</CardTitle>
            </CardHeader>
            <CardContent>
                <dl class="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                    <DetailItem label="Street address" :value="record.address" />
                    <DetailItem label="Apartment, suite or unit" :value="record.address2" />
                    <DetailItem label="City, state and ZIP" :value="locality || null" />
                    <DetailItem label="Country" :value="record.country" />
                    <DetailItem
                        label="Map pin"
                        :value="
                            record.latitude === null || record.longitude === null
                                ? 'Not pinned. Edit the address and pick a match from the search.'
                                : `${record.latitude}, ${record.longitude}`
                        "
                    />
                    <DetailItem label="Added" :value="formatDateTime(record.created_at)" />
                    <DetailItem label="Updated" :value="formatDateTime(record.updated_at)" />
                    <DetailItem
                        v-if="record.deleted_at"
                        label="Deleted"
                        :value="formatDateTime(record.deleted_at)"
                    />
                </dl>
            </CardContent>
        </Card>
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
