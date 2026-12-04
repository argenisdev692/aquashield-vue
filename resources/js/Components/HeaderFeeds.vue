<script setup lang="ts">
/**
 * The two header menus: new leads (bell) and unread contact messages (inbox).
 * An account without the list permission does not get the icon at all.
 */
import { computed } from 'vue';
import { usePage } from '@inertiajs/vue3';
import HeaderInbox, { type InboxItem } from '@/Components/HeaderInbox.vue';
import { formatDateTime } from '@/lib/date';
import { useUnreadContacts } from '@/Modules/ContactSupport/composables/useUnreadContacts';
import { useNewLeads } from '@/Modules/LeadAppointment/composables/useNewLeads';

const page = usePage();
const can = (permission: string): boolean =>
    (page.props.authPermissions ?? []).includes(permission);

const { allowed: seesLeads, count: leadCount, latest: leads } = useNewLeads();
const { allowed: seesContacts, count: contactCount, latest: contacts } = useUnreadContacts();

const leadItems = computed<InboxItem[]>(() =>
    leads.value.map((lead) => ({
        id: lead.uuid,
        title: lead.full_name,
        time: formatDateTime(lead.created_at),
        href: can('VIEW_LEAD') ? `/leads/${lead.uuid}` : undefined,
        unread: true,
    })),
);

const contactItems = computed<InboxItem[]>(() =>
    contacts.value.map((contact) => ({
        id: contact.uuid,
        title: contact.full_name,
        body: contact.subject,
        time: formatDateTime(contact.created_at),
        href: can('VIEW_CONTACT_SUPPORT') ? `/contact-supports/${contact.uuid}` : undefined,
        unread: true,
    })),
);
</script>

<template>
    <HeaderInbox
        v-if="seesLeads"
        kind="leads"
        :items="leadItems"
        :count="leadCount"
        :footer="{
            label: 'View all new leads',
            href: '/leads?filter[status]=new&filter[spam]=ham',
        }"
    />
    <HeaderInbox
        v-if="seesContacts"
        kind="contacts"
        :items="contactItems"
        :count="contactCount"
        :footer="{ label: 'Open the contact inbox', href: '/contact-supports' }"
    />
</template>
