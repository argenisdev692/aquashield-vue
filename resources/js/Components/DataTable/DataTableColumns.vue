<script setup lang="ts" generic="TData">
/**
 * Column visibility and row density. Visibility is presentation only: hiding a
 * column never triggers a visit or changes the export. A locked column stays
 * visible, and so does the last remaining one.
 */
import { computed, useId } from 'vue';
import { Columns3, Lock } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { columnId, type SimpleColumn } from '@/lib/data-table';
import type { TableDensity } from '@/lib/table-preferences';
import { Button } from '@/Components/ui/button';
import { Checkbox } from '@/Components/ui/checkbox';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/Components/ui/popover';
import { Switch } from '@/Components/ui/switch';

const { columns, visibility } = defineProps<{
    columns: readonly SimpleColumn<TData>[];
    visibility: Readonly<Record<string, boolean>>;
}>();

const density = defineModel<TableDensity>('density', { required: true });
const emit = defineEmits<{ toggle: [id: string, visible: boolean]; showAll: [] }>();
const densityId = useId();

const rows = computed(() => {
    const visibleCount = columns.filter((column) => visibility[columnId(column)] !== false).length;

    return columns.map((column) => {
        const id = columnId(column);
        const visible = visibility[id] !== false;
        const locked = column.hidable === false;
        const lastVisible = visible && visibleCount <= 1;

        return {
            id,
            label: column.header,
            visible,
            locked,
            disabled: locked || lastVisible,
            title: locked
                ? 'This column is always visible'
                : lastVisible
                  ? 'Keep at least one column visible'
                  : undefined,
        };
    });
});

const hiddenCount = computed(() => rows.value.filter((row) => !row.visible).length);
const isDefault = computed(() => hiddenCount.value === 0 && density.value === 'comfortable');

const reset = (): void => {
    emit('showAll');
    density.value = 'comfortable';
};
</script>

<template>
    <Popover>
        <PopoverTrigger as-child>
            <Button variant="outline" size="toolbar">
                <Columns3
                    class="text-surface-500 dark:text-surface-300 size-3.5"
                    aria-hidden="true"
                />
                Columns
                <span
                    v-if="hiddenCount > 0"
                    class="bg-surface-100 text-surface-600 dark:bg-surface-800 dark:text-surface-300 rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums"
                >
                    {{ hiddenCount }}
                </span>
            </Button>
        </PopoverTrigger>

        <PopoverContent align="end" class="w-72 gap-0 p-2">
            <div class="flex items-center justify-between px-2 py-1.5">
                <PopoverTitle class="text-surface-900 dark:text-surface-0 text-sm font-semibold">
                    Columns
                </PopoverTitle>
                <span class="text-surface-500 dark:text-surface-300 text-[11px] tabular-nums">
                    {{ rows.length - hiddenCount }} of {{ rows.length }}
                </span>
            </div>

            <div class="flex flex-col gap-0.5">
                <div
                    v-for="row in rows"
                    :key="row.id"
                    :class="
                        cn(
                            'flex items-center gap-2.5 rounded-md px-2 py-1.5',
                            row.disabled && 'opacity-60',
                        )
                    "
                    :title="row.title"
                >
                    <Checkbox
                        :model-value="row.visible"
                        :disabled="row.disabled"
                        :aria-label="row.label"
                        @update:model-value="emit('toggle', row.id, $event === true)"
                    />
                    <span
                        class="text-surface-700 dark:text-surface-200 min-w-0 flex-1 truncate text-sm"
                    >
                        {{ row.label }}
                    </span>
                    <Lock
                        v-if="row.locked"
                        class="text-surface-400 size-3.5 shrink-0"
                        aria-hidden="true"
                    />
                </div>
            </div>

            <div class="border-aq-shell-line mt-1 border-t pt-2">
                <div class="flex items-center justify-between gap-3 rounded-md px-2 py-1.5">
                    <label :for="densityId" class="text-surface-700 dark:text-surface-200 text-sm">
                        Compact rows
                    </label>
                    <Switch
                        :id="densityId"
                        size="sm"
                        :model-value="density === 'compact'"
                        @update:model-value="density = $event ? 'compact' : 'comfortable'"
                    />
                </div>
            </div>

            <div class="border-aq-shell-line mt-1 border-t pt-1">
                <Button
                    variant="ghost"
                    size="sm"
                    class="h-8 w-full justify-start px-2 text-xs"
                    :disabled="isDefault"
                    @click="reset"
                >
                    Reset to defaults
                </Button>
            </div>
        </PopoverContent>
    </Popover>
</template>
