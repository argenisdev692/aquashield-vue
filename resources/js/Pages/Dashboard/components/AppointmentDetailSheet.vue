<script setup lang="ts">
/**
 * Appointment drawer content: the slim calendar event at once, the full file
 * when the detail query lands.
 */
import { computed } from 'vue';
import { Link } from '@inertiajs/vue3';
import { Button } from '@/Components/ui/button';
import { SheetDescription, SheetHeader, SheetTitle } from '@/Components/ui/sheet';
import { Skeleton } from '@/Components/ui/skeleton';
import { formatDateTime } from '@/lib/date';
import { humanize } from '@/lib/utils';
import type { AppointmentDetail } from '@/Modules/LeadAppointment/composables/useAppointmentDetail';
import type { CalendarEvent } from '@/Modules/LeadAppointment/composables/useCalendarEvents';

const { event, appointment, isPending, isError, canViewAppointment, canViewLead } = defineProps<{
    event: CalendarEvent;
    appointment: AppointmentDetail | null;
    isPending: boolean;
    isError: boolean;
    canViewAppointment: boolean;
    canViewLead: boolean;
}>();

const loading = computed(() => canViewAppointment && isPending);
const timezone = computed(() => appointment?.timezone ?? event.timezone);

const when = (value: string): string =>
    formatDateTime(value, 'en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: timezone.value,
    });

const term = 'font-semibold text-surface-900 dark:text-surface-0';
</script>

<template>
    <SheetHeader>
        <SheetTitle class="text-surface-900 dark:text-surface-0 text-lg font-bold">
            {{ appointment?.customer_name ?? event.customer_name }}
        </SheetTitle>
        <SheetDescription>
            {{ humanize(appointment?.kind ?? event.kind) }} ·
            {{ humanize(appointment?.status ?? event.status) }}
        </SheetDescription>
    </SheetHeader>

    <div
        :aria-busy="loading || undefined"
        class="text-surface-600 dark:text-surface-300 flex flex-col gap-3 px-4 text-sm"
    >
        <template v-if="loading">
            <Skeleton class="h-5 w-3/4" />
            <Skeleton class="h-5 w-1/2" />
            <Skeleton class="h-16 w-full" />
        </template>
        <template v-else>
            <p>
                <span :class="term">When:</span>
                {{ when(appointment?.starts_at_local ?? event.starts_at_local) }}
                <template v-if="appointment">– {{ when(appointment.ends_at_local) }}</template>
            </p>
            <p><span :class="term">Timezone:</span> {{ timezone }}</p>
            <template v-if="appointment">
                <p><span :class="term">Property:</span> {{ appointment.address_line || '—' }}</p>
                <p v-if="appointment.notes !== null">
                    <span :class="term">Notes:</span> {{ appointment.notes }}
                </p>
                <p v-if="appointment.cancel_reason !== null">
                    <span :class="term">Cancelled:</span> {{ appointment.cancel_reason }}
                </p>
            </template>
        </template>

        <p v-if="canViewAppointment && isError" role="alert" class="text-aq-danger-strong text-sm">
            The full appointment could not be loaded. Open the appointment file to retry.
        </p>
    </div>

    <div class="mt-2 flex flex-col gap-2 px-4">
        <Button v-if="canViewAppointment" as-child class="w-full">
            <Link :href="`/appointments/${event.uuid}`">Open appointment</Link>
        </Button>
        <Button v-if="canViewLead" as-child variant="outline" class="w-full">
            <Link :href="`/leads/${appointment?.lead_uuid ?? event.lead_uuid}`">Open lead</Link>
        </Button>
    </div>
</template>
