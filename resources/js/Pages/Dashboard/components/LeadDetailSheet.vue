<script setup lang="ts">
/** Lead drawer content. The page owns the single `Sheet` shell. */
import { Link } from '@inertiajs/vue3';
import { CalendarPlus } from '@lucide/vue';
import { Button } from '@/Components/ui/button';
import { SheetDescription, SheetHeader, SheetTitle } from '@/Components/ui/sheet';
import { Tag } from '@/Components/ui/tag';
import { formatDateTime, formatWallClockDateTime } from '@/lib/date';
import { humanize } from '@/lib/utils';
import type { LeadCard, ScheduleLead } from '../types';

const { lead, canScheduleAppointment, canViewLead } = defineProps<{
    lead: LeadCard;
    canScheduleAppointment: boolean;
    canViewLead: boolean;
}>();

const emit = defineEmits<{ schedule: [lead: ScheduleLead] }>();

const schedule = (): void =>
    emit('schedule', {
        uuid: lead.uuid,
        name: lead.full_name,
        phone: lead.phone,
        region: lead.region,
    });

const term = 'font-semibold text-surface-900 dark:text-surface-0';
</script>

<template>
    <SheetHeader>
        <SheetTitle class="text-surface-900 dark:text-surface-0 text-lg font-bold">
            {{ lead.full_name }}
        </SheetTitle>
        <SheetDescription>
            {{ humanize(lead.status) }} · {{ humanize(lead.source) }}
        </SheetDescription>
    </SheetHeader>

    <div class="text-surface-600 dark:text-surface-300 flex flex-col gap-3 px-4 text-sm">
        <p><span :class="term">Phone:</span> {{ lead.phone ?? '—' }}</p>
        <p>
            <span :class="term">Location:</span>
            {{ [lead.city, lead.state].filter(Boolean).join(', ') || humanize(lead.region ?? '—') }}
        </p>
        <p><span :class="term">Created:</span> {{ formatDateTime(lead.created_at) }}</p>
        <p v-if="lead.inspection_at !== null">
            <span :class="term">Inspection:</span>
            {{ formatWallClockDateTime(lead.inspection_at) }}
        </p>
        <Tag v-if="lead.is_emergency" variant="destructive" class="self-start">Emergency</Tag>
    </div>

    <div class="mt-2 flex flex-col gap-2 px-4">
        <Button v-if="canScheduleAppointment" class="w-full gap-2" @click="schedule">
            <CalendarPlus class="size-4" aria-hidden="true" />
            Schedule visit
        </Button>
        <Button v-if="canViewLead" as-child variant="outline" class="w-full">
            <Link :href="`/leads/${lead.uuid}`">Open lead</Link>
        </Button>
    </div>
</template>
