<script setup lang="ts">
/**
 * The four period metrics. The server owns the numbers, series and comparison
 * window; this maps them to the shared card with period-scoped destinations.
 */
import { computed } from 'vue';
import { CalendarCheck, CalendarClock, Trophy, UserPlus } from '@lucide/vue';
import KpiCard from '@/Components/KpiCard.vue';
import type { TableFilters } from '@/lib/table';
import { dashboardMetricLinks } from '../dashboardLinks';
import { periodDelta } from '../dashboardMetrics';

type DashboardStats = Modules.LeadAppointment.Application.Dtos.DashboardStatsData;

const {
    stats,
    rangeFrom,
    rangeTo,
    filters = {},
    canViewLeads,
    canViewCalendar,
} = defineProps<{
    stats: DashboardStats;
    rangeFrom: string;
    rangeTo: string;
    /** Dashboard region/source scope; used by the drill-down links. */
    filters?: TableFilters;
    canViewLeads: boolean;
    canViewCalendar: boolean;
}>();

const cards = computed(() => {
    const links = dashboardMetricLinks(rangeFrom, rangeTo, filters);
    const leads = canViewLeads;
    const calendar = canViewCalendar;

    return [
        { label: 'New leads', metric: stats.leads, icon: UserPlus, href: leads && links.newLeads },
        {
            label: 'Inspections',
            metric: stats.inspections,
            icon: CalendarCheck,
            href: calendar && links.inspections,
        },
        { label: 'Won', metric: stats.won, icon: Trophy, href: leads && links.won },
        {
            label: 'Appointments',
            metric: stats.appointments,
            icon: CalendarClock,
            href: calendar && links.appointments,
        },
    ].map((card) => ({
        ...card,
        href: card.href || undefined,
        delta: periodDelta(card.metric),
    }));
});
</script>

<template>
    <section id="kpis" aria-label="Key metrics" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
            v-for="(card, index) in cards"
            :key="card.label"
            :label="card.label"
            :value="card.metric.current"
            :delta="card.delta.label"
            :trend="card.delta.trend"
            :series="card.metric.series"
            :index="index"
            :href="card.href"
        >
            <template #icon>
                <component :is="card.icon" class="size-5" aria-hidden="true" />
            </template>
        </KpiCard>
    </section>
</template>
