<script setup lang="ts">
/** One contact message, read-only: the visitor's words stay as submitted. */
import { computed } from 'vue';
import { Head, Link } from '@inertiajs/vue3';
import { ArrowLeft, Mail, MailOpen, RotateCcw, Trash2 } from '@lucide/vue';
import AppLayout from '@/layouts/AppLayout.vue';
import CrudDialog from '@/Components/DataTable/CrudDialog.vue';
import AppButton from '@/Components/Forms/AppButton.vue';
import PageHeader from '@/Components/PageHeader.vue';
import { Button } from '@/Components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/Components/ui/card';
import { Tag, type TagVariant } from '@/Components/ui/tag';
import { formatDateTime } from '@/lib/date';
import { useContactSupportActions } from '@/Modules/ContactSupport/composables/useContactSupportActions';

defineOptions({ layout: AppLayout, inheritAttrs: false });

const { contact, canUpdate, canDelete, canRestore } = defineProps<{
    contact: Modules.ContactSupport.Data.ContactSupportDetailData;
    canUpdate: boolean;
    canDelete: boolean;
    canRestore: boolean;
}>();

const {
    busy,
    actionError,
    pendingDelete,
    deletePending,
    deleteError,
    markRead,
    restore,
    askDelete,
    cancelDelete,
    confirmDelete,
} = useContactSupportActions();

const status = computed<{ label: string; variant: TagVariant }>(() => {
    if (contact.deleted_at !== null) {
        return { label: 'Deleted', variant: 'destructive' };
    }

    return contact.is_read
        ? { label: 'Read', variant: 'default' }
        : { label: 'Unread', variant: 'warning' };
});

const consent = computed(() => {
    if (!contact.sms_consent) {
        return 'Not given';
    }

    const when = formatDateTime(contact.sms_consent_at);
    const evidence = [
        when && `on ${when}`,
        contact.sms_consent_source && `via ${contact.sms_consent_source}`,
        contact.consent_text_version && `text ${contact.consent_text_version}`,
    ].filter(Boolean);

    return ['Given', ...evidence].join(' · ');
});

const details = computed(() => [
    { label: 'Name', value: contact.full_name },
    { label: 'Email', value: contact.email },
    { label: 'Phone', value: contact.phone },
    { label: 'Received', value: formatDateTime(contact.created_at) || '—' },
    { label: 'SMS consent', value: consent.value },
    ...(contact.deleted_at !== null
        ? [{ label: 'Deleted', value: formatDateTime(contact.deleted_at) }]
        : []),
]);
</script>

<template>
    <!-- No name or subject in the title: it ends up in browser history. -->
    <Head title="Message · Contact inbox" />
    <PageHeader :title="contact.subject" :subtitle="`From ${contact.full_name}`">
        <template #actions>
            <Button as-child variant="outline">
                <Link href="/contact-supports">
                    <ArrowLeft class="size-4" aria-hidden="true" />
                    Inbox
                </Link>
            </Button>
            <AppButton
                v-if="canUpdate"
                :loading="busy"
                @click="markRead(contact.uuid, !contact.is_read)"
            >
                <component
                    :is="contact.is_read ? Mail : MailOpen"
                    class="size-4"
                    aria-hidden="true"
                />
                {{ contact.is_read ? 'Mark as unread' : 'Mark as read' }}
            </AppButton>
            <AppButton v-if="canRestore" :loading="busy" @click="restore(contact.uuid)">
                <RotateCcw class="size-4" aria-hidden="true" />
                Restore
            </AppButton>
            <Button v-if="canDelete" variant="destructive" @click="askDelete(contact)">
                <Trash2 class="size-4" aria-hidden="true" />
                Delete
            </Button>
        </template>
    </PageHeader>

    <p
        v-if="actionError"
        role="alert"
        class="border-aq-danger/40 bg-aq-danger/5 text-aq-danger-strong mt-4 rounded-lg border px-3 py-2 text-sm"
    >
        {{ actionError }}
    </p>

    <Card class="mt-6">
        <CardHeader>
            <CardTitle class="flex flex-wrap items-center gap-2">
                Message
                <Tag :variant="status.variant">{{ status.label }}</Tag>
            </CardTitle>
        </CardHeader>
        <CardContent class="flex flex-col gap-6">
            <p class="text-sm leading-relaxed wrap-break-word whitespace-pre-wrap">
                {{ contact.message }}
            </p>
            <dl class="border-aq-content-line grid gap-5 border-t pt-5 sm:grid-cols-2">
                <div v-for="detail in details" :key="detail.label" class="min-w-0">
                    <dt
                        class="text-surface-500 dark:text-surface-300 text-xs font-medium tracking-wide"
                    >
                        {{ detail.label }}
                    </dt>
                    <dd class="mt-1 text-sm wrap-break-word">{{ detail.value }}</dd>
                </div>
            </dl>
        </CardContent>
    </Card>

    <CrudDialog
        :open="pendingDelete !== null"
        title="Delete this message?"
        description="The message is soft-deleted and can be restored later."
        confirm-label="Delete message"
        confirm-variant="destructive"
        :loading="deletePending"
        :error="deleteError"
        @update:open="(next) => !next && cancelDelete()"
        @confirm="confirmDelete"
    >
        <p class="text-surface-600 dark:text-surface-300 text-sm">From {{ contact.full_name }}</p>
    </CrudDialog>
</template>
