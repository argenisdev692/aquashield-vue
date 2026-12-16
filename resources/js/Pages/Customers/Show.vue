<script setup lang="ts">
/** The customer file: contact details and the properties they are linked to. */
import { computed, defineAsyncComponent } from 'vue';
import { Head, Link, usePage } from '@inertiajs/vue3';
import { ArrowLeft, Mail, Pencil, Phone, Plus, RotateCcw, Trash2 } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import FormAlert from '@/Components/Forms/FormAlert.vue';
import NotSet from '@/Components/NotSet.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Avatar, AvatarFallback } from '@/Components/ui/avatar';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/ui/card';
import { Tag } from '@/Components/ui/tag';
import { formatDateTime } from '@/lib/date';
import DetailItem from '@/Modules/Customers/components/DetailItem.vue';
import { useRecordActions } from '@/Modules/Customers/composables/useRecordActions';
import { cityLine, initials, mailtoHref, streetLine, telHref } from '@/Modules/Customers/contact';

const PhoneText = defineAsyncComponent(() => import('@/Modules/Catalogs/components/PhoneText.vue'));

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { customer, canUpdate, canDelete, canRestore, canCreateProperty } = defineProps<{
    customer: Modules.Customers.Data.CustomerDetailData;
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
    canCreateProperty: boolean;
}>();

const page = usePage<{ authPermissions?: string[] }>();
const record = computed(() => customer.data);
const phone = computed(() => record.value.cell_phone ?? record.value.home_phone);
const base = computed(() => `/customers/${record.value.uuid}`);

/* The server sends no address to someone who may not view properties. */
const canViewProperties = computed(
    () => page.props.authPermissions?.includes('VIEW_PROPERTY') ?? false,
);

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
} = useRecordActions('/customers', 'customer');
</script>

<template>
    <Head :title="`${record.full_name} · Customer`" />
    <Link
        href="/customers"
        class="text-surface-600 hover:text-aq-accent-text dark:text-surface-300 mb-3 inline-flex items-center gap-1 text-sm transition-colors duration-150 motion-reduce:transition-none"
    >
        <ArrowLeft class="size-4" aria-hidden="true" />
        Customers
    </Link>

    <div class="flex items-start gap-3">
        <Avatar size="lg" aria-hidden="true">
            <AvatarFallback>{{ initials(record.first_name, record.last_name) }}</AvatarFallback>
        </Avatar>
        <PageHeader
            class="min-w-0 flex-1"
            :title="record.full_name"
            :subtitle="record.occupation ?? undefined"
        >
            <template #actions>
                <Button v-if="phone" as-child variant="outline">
                    <a :href="telHref(phone)">
                        <Phone class="size-4" aria-hidden="true" />
                        Call
                    </a>
                </Button>
                <Button v-if="record.email" as-child variant="outline">
                    <a :href="mailtoHref(record.email)">
                        <Mail class="size-4" aria-hidden="true" />
                        Email
                    </a>
                </Button>
                <Button v-if="canUpdate" as-child>
                    <Link :href="`${base}/edit`">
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
                    @click="askDelete({ uuid: record.uuid, name: record.full_name })"
                >
                    <Trash2 class="size-4" aria-hidden="true" />
                    Delete
                </Button>
            </template>
        </PageHeader>
    </div>

    <div v-if="record.deleted_at" class="mt-3">
        <Tag variant="destructive">Deleted</Tag>
    </div>
    <FormAlert class="mt-4" :message="writeError" />

    <div class="mt-6 grid items-start gap-4 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <Card>
            <CardHeader>
                <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent>
                <dl class="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                    <DetailItem label="Email">
                        <a
                            v-if="record.email"
                            :href="mailtoHref(record.email)"
                            class="text-aq-accent-text break-all transition-colors duration-150 hover:underline motion-reduce:transition-none"
                        >
                            {{ record.email }}
                        </a>
                        <NotSet v-else />
                    </DetailItem>
                    <DetailItem label="Cell phone">
                        <a
                            v-if="record.cell_phone"
                            :href="telHref(record.cell_phone)"
                            class="text-aq-accent-text tabular-nums transition-colors duration-150 hover:underline motion-reduce:transition-none"
                        >
                            <PhoneText :value="record.cell_phone" />
                        </a>
                        <NotSet v-else />
                    </DetailItem>
                    <DetailItem label="Home phone">
                        <a
                            v-if="record.home_phone"
                            :href="telHref(record.home_phone)"
                            class="text-aq-accent-text tabular-nums transition-colors duration-150 hover:underline motion-reduce:transition-none"
                        >
                            <PhoneText :value="record.home_phone" />
                        </a>
                        <NotSet v-else />
                    </DetailItem>
                    <DetailItem label="Added on" :value="formatDateTime(record.created_at)" />
                </dl>
            </CardContent>
        </Card>

        <Card>
            <CardHeader class="flex flex-row flex-wrap items-center justify-between gap-3">
                <CardTitle>
                    Properties
                    <template v-if="canViewProperties">({{ customer.properties.length }})</template>
                </CardTitle>
                <Button v-if="canCreateProperty" as-child size="sm">
                    <Link :href="`/properties/create?customer=${record.uuid}`">
                        <Plus class="size-4" aria-hidden="true" />
                        Add property
                    </Link>
                </Button>
            </CardHeader>
            <CardContent>
                <p
                    v-if="!canViewProperties || customer.properties.length === 0"
                    class="text-surface-600 dark:text-surface-300 py-4 text-sm"
                >
                    {{
                        canViewProperties
                            ? 'This customer is not on any property yet.'
                            : 'Your role cannot view property records.'
                    }}
                </p>
                <ul v-else class="divide-surface-200 dark:divide-surface-800 divide-y">
                    <li
                        v-for="property in customer.properties"
                        :key="property.property_uuid"
                        class="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                        <span class="min-w-0">
                            <Link
                                :href="`/properties/${property.property_uuid}`"
                                class="text-aq-accent-text focus-visible:outline-aq-focus block font-medium wrap-break-word transition-colors duration-150 hover:underline focus-visible:outline-2 motion-reduce:transition-none"
                            >
                                {{ streetLine(property) }}
                            </Link>
                            <span class="text-surface-600 dark:text-surface-300 block text-sm">
                                {{ cityLine(property) }}
                            </span>
                        </span>
                        <Tag variant="outline">{{ property.role_label }}</Tag>
                    </li>
                </ul>
            </CardContent>
        </Card>
    </div>

    <CrudDialog
        :open="pendingDelete !== null"
        title="Delete customer?"
        description="The record is soft-deleted and can be restored later. The only owner of a property cannot be deleted."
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
