<script setup lang="ts">
import { Tag } from '@/Components/ui/tag';
import { formatDateTime } from '@/lib/date';
import { humanize } from '@/lib/utils';
import { statusVariant, type LeadRow } from './leadColumns';

const { column, row } = defineProps<{ column: keyof LeadRow & string; row: LeadRow }>();
</script>

<template>
    <span v-if="column === 'full_name'" class="flex min-w-0 flex-col">
        <span class="flex min-w-0 items-center gap-2">
            <span class="text-surface-900 dark:text-surface-0 truncate font-medium">
                {{ row.full_name }}
            </span>
            <Tag v-if="row.is_emergency" variant="destructive">Emergency</Tag>
            <Tag v-if="row.deleted_at !== null" variant="destructive">Deleted</Tag>
        </span>
        <span class="text-surface-500 dark:text-surface-300 truncate text-xs sm:hidden">
            {{ row.phone ?? row.email ?? '—' }}
        </span>
    </span>
    <span v-else-if="column === 'phone'" class="text-surface-600 dark:text-surface-300">
        {{ row.phone || '—' }}
    </span>
    <Tag v-else-if="column === 'status'" :variant="statusVariant(row.status)">
        {{ humanize(row.status) }}
    </Tag>
    <span v-else-if="column === 'source'" class="text-surface-600 dark:text-surface-300">
        {{ humanize(row.source) }}
    </span>
    <span
        v-else-if="column === 'city'"
        class="text-surface-600 dark:text-surface-300 block truncate"
    >
        {{ [row.city, row.state].filter(Boolean).join(', ') || '—' }}
    </span>
    <span
        v-else-if="column === 'owner_name'"
        class="text-surface-600 dark:text-surface-300 block truncate"
    >
        {{ row.owner_name || 'Unassigned' }}
    </span>
    <template v-else-if="column === 'created_at'">{{ formatDateTime(row.created_at) }}</template>
</template>
