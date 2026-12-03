<script setup lang="ts">
/** View selector, period, scope filters and the one-line pipeline summary. */
import { computed } from 'vue';
import { CalendarClock, KanbanSquare, Table2 } from '@lucide/vue';
import CrudFilters from '@/Components/DataTable/CrudFilters.vue';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/Components/ui/select';
import type { CrudFilterDef } from '@/lib/crud-filters';
import type { TableFilters, TableState } from '@/lib/table';
import { cn } from '@/lib/utils';
import type { DashboardView, Option } from '../types';

const {
    view,
    canViewLeads,
    canViewCalendar,
    pipelineTotal,
    stageCount,
    rangeOptions,
    range,
    filterDefs,
    filterState,
    disabled,
} = defineProps<{
    view: DashboardView;
    canViewLeads: boolean;
    canViewCalendar: boolean;
    pipelineTotal: number;
    stageCount: number;
    rangeOptions: Option[];
    range: string;
    filterDefs: CrudFilterDef[];
    filterState: TableState;
    disabled: boolean;
}>();

const emit = defineEmits<{
    viewChange: [view: DashboardView];
    rangeChange: [range: string];
    filtersChange: [patch: TableFilters];
}>();

const segments = computed(() =>
    [
        { id: 'kanban' as const, label: 'Kanban', icon: KanbanSquare, show: canViewLeads },
        { id: 'table' as const, label: 'Table', icon: Table2, show: canViewLeads },
        { id: 'calendar' as const, label: 'Calendar', icon: CalendarClock, show: canViewCalendar },
    ].filter((segment) => segment.show),
);

const rangeLabel = computed(
    () => rangeOptions.find((option) => option.value === range)?.label ?? range,
);
</script>

<template>
    <div
        class="border-aq-content-line mb-3 flex flex-col gap-3 rounded-xl border p-2 xl:flex-row xl:items-center xl:justify-between"
    >
        <div
            role="group"
            aria-label="Pipeline view"
            class="border-aq-content-line bg-surface-100/70 dark:bg-surface-950/40 inline-flex items-center gap-0.5 self-start rounded-lg border p-1"
        >
            <button
                v-for="segment in segments"
                :key="segment.id"
                type="button"
                :aria-pressed="view === segment.id"
                :class="
                    cn(
                        'focus-visible:outline-aq-focus inline-flex h-8 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 motion-reduce:transition-none',
                        view === segment.id
                            ? 'bg-surface-0 text-surface-900 ring-aq-content-line dark:bg-surface-800 dark:text-surface-0 shadow-sm ring-1'
                            : 'text-surface-500 hover:bg-surface-0/70 hover:text-surface-900 dark:text-surface-300 dark:hover:bg-surface-800/60 dark:hover:text-surface-0',
                    )
                "
                @click="emit('viewChange', segment.id)"
            >
                <component
                    :is="segment.icon"
                    :class="
                        cn(
                            'size-3.5 shrink-0',
                            view === segment.id ? 'text-aq-accent-text' : 'text-surface-400',
                        )
                    "
                    aria-hidden="true"
                />
                {{ segment.label }}
            </button>
        </div>

        <div class="flex flex-wrap items-center gap-2">
            <p
                v-if="canViewLeads && pipelineTotal > 0"
                class="text-surface-600 dark:text-surface-300 text-xs"
            >
                <span class="text-surface-700 dark:text-surface-200 font-semibold tabular-nums">
                    {{ pipelineTotal }}
                </span>
                {{ pipelineTotal === 1 ? 'lead' : 'leads' }} across {{ stageCount }}
                {{ stageCount === 1 ? 'stage' : 'stages' }}
            </p>

            <Select
                :model-value="range"
                :disabled="disabled"
                @update:model-value="emit('rangeChange', String($event))"
            >
                <SelectTrigger class="w-40" aria-label="Metric period">
                    <SelectValue>{{ rangeLabel }}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                    <SelectItem
                        v-for="option in rangeOptions"
                        :key="option.value"
                        :value="option.value"
                    >
                        {{ option.label }}
                    </SelectItem>
                </SelectContent>
            </Select>

            <CrudFilters
                v-if="canViewLeads"
                :defs="filterDefs"
                :state="filterState"
                :disabled="disabled"
                class="w-auto"
                @change="emit('filtersChange', $event)"
            />
        </div>
    </div>
</template>
