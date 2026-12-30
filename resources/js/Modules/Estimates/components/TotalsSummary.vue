<script lang="ts">
export interface TotalsRow {
    label: string;
    value: string;
    /** The figures people look for: the total and what is left to pay. */
    strong?: boolean;
}
</script>

<script setup lang="ts">
import { cn } from '@/lib/utils';

const { rows } = defineProps<{ rows: readonly TotalsRow[] }>();
</script>

<template>
    <dl class="flex w-full flex-col gap-1.5 text-sm sm:max-w-sm sm:self-end">
        <div
            v-for="row in rows"
            :key="row.label"
            :class="
                cn(
                    'flex justify-between gap-6',
                    row.strong && 'border-aq-content-line border-t pt-1.5 text-base font-bold',
                )
            "
        >
            <dt :class="row.strong ? undefined : 'text-surface-600 dark:text-surface-300'">
                {{ row.label }}
            </dt>
            <dd class="tabular-nums">{{ row.value }}</dd>
        </div>
    </dl>
</template>
