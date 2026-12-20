<script setup lang="ts">
/**
 * One config-driven filter panel for every list screen.
 *
 * The panel is a draft: seeded from the URL when it opens, edited locally and
 * committed as one `change` on Apply, so a select does not snap back during the
 * round-trip and three changed fields do not fire three visits. Applied filters
 * stay visible as a count badge and removable chips.
 */
import { computed, shallowRef, type HTMLAttributes } from 'vue';
import { Filter, X } from '@lucide/vue';
import {
    asList,
    asString,
    blankFilterPatch,
    buildFilterChips,
    buildPatch,
    countActiveDefs,
    countUnknownFilters,
    dateKeys,
    type CrudFilterDef,
} from '@/lib/crud-filters';
import type { TableFilters, TableFilterValue, TableState } from '@/lib/table';
import { cn } from '@/lib/utils';
import { Button } from '@/Components/ui/button';
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from '@/Components/ui/popover';
import DateRangeFilter from './filters/DateRangeFilter.vue';
import ListFilter from './filters/ListFilter.vue';
import SelectFilter from './filters/SelectFilter.vue';
import TextFilter from './filters/TextFilter.vue';

const {
    defs,
    state,
    disabled = false,
    class: className = undefined,
} = defineProps<{
    defs: readonly CrudFilterDef[];
    state: TableState;
    disabled?: boolean;
    /** The dashboard passes `w-auto` to sit beside other toolbar controls. */
    class?: HTMLAttributes['class'];
}>();

const emit = defineEmits<{ change: [patch: TableFilters] }>();

/** Above this an option list needs a search box. */
const SEARCHABLE_FROM = 40;

const open = shallowRef(false);
const draft = shallowRef<TableFilters>({ ...state.filters });

const count = (filters: TableFilters): number =>
    countActiveDefs(defs, filters) + countUnknownFilters(defs, filters);

const activeCount = computed(() => count(state.filters));
const draftCount = computed(() => count(draft.value));
const draftPatch = computed(() => buildPatch(defs, draft.value));
const dirty = computed(
    () => JSON.stringify(draftPatch.value) !== JSON.stringify(buildPatch(defs, state.filters)),
);

// A chip lives outside the panel: close it so its draft cannot go stale.
const commit = (patch: TableFilters): void => {
    open.value = false;
    emit('change', patch);
};

const chips = computed(() => buildFilterChips(defs, state.filters, commit));

const setDraft = (patch: Record<string, TableFilterValue>): void => {
    draft.value = { ...draft.value, ...patch };
};

const onOpenChange = (next: boolean): void => {
    if (next) {
        // A saved view or back/forward may have replaced the URL.
        draft.value = { ...state.filters };
    }

    open.value = next;
};

const reset = (): void => {
    draft.value = {};
    emit('change', blankFilterPatch(defs, state.filters));
};

const cancel = (): void => {
    draft.value = { ...state.filters };
    open.value = false;
};

const usesList = (def: CrudFilterDef): boolean =>
    def.type === 'multi-select' ||
    (def.type === 'select' && (def.searchable ?? def.options.length > SEARCHABLE_FROM));
</script>

<template>
    <div v-if="defs.length > 0" :class="cn('flex w-full flex-wrap items-center gap-2', className)">
        <Popover :open="open" @update:open="onOpenChange">
            <PopoverTrigger as-child>
                <Button
                    variant="outline"
                    size="toolbar"
                    :disabled="disabled"
                    :aria-label="activeCount > 0 ? `Filters, ${activeCount} active` : 'Filters'"
                    :class="
                        cn(
                            activeCount > 0 &&
                                'border-aq-accent/50 bg-aq-accent/10 text-surface-900 dark:bg-aq-accent/15 dark:text-surface-0',
                        )
                    "
                >
                    <Filter
                        :class="
                            cn(
                                'size-3.5',
                                activeCount > 0
                                    ? 'text-aq-accent'
                                    : 'text-surface-500 dark:text-surface-300',
                            )
                        "
                        aria-hidden="true"
                    />
                    Filters
                    <span
                        v-if="activeCount > 0"
                        class="bg-aq-accent/15 text-aq-accent-text rounded-full px-1.5 py-0.5 text-xs font-semibold tabular-nums"
                    >
                        {{ activeCount }}
                    </span>
                </Button>
            </PopoverTrigger>

            <PopoverContent align="start" class="w-[min(92vw,22rem)] gap-0 p-0">
                <div
                    class="border-aq-shell-line flex items-center justify-between border-b px-4 py-3"
                >
                    <PopoverTitle
                        class="text-surface-900 dark:text-surface-0 text-sm font-semibold"
                    >
                        Filters
                    </PopoverTitle>
                    <Button
                        variant="ghost"
                        size="sm"
                        class="h-7 px-2 text-xs"
                        :disabled="disabled || (draftCount === 0 && activeCount === 0)"
                        @click="reset"
                    >
                        Reset
                    </Button>
                </div>

                <div class="flex max-h-[min(60vh,26rem)] flex-col gap-4 overflow-y-auto px-4 py-4">
                    <template v-for="def in defs" :key="def.key">
                        <TextFilter
                            v-if="def.type === 'text'"
                            :name="def.key"
                            :label="def.label"
                            :placeholder="def.placeholder"
                            :disabled="disabled"
                            :model-value="asString(draft[def.key])"
                            @update:model-value="setDraft({ [def.key]: $event })"
                        />
                        <DateRangeFilter
                            v-else-if="def.type === 'date-range'"
                            :label="def.label"
                            :presets="def.presets !== false"
                            :time-zone="def.timeZone"
                            :disabled="disabled"
                            :from="asString(draft[dateKeys(def).fromKey])"
                            :to="asString(draft[dateKeys(def).toKey])"
                            @change="
                                (from, to) =>
                                    def.type === 'date-range' &&
                                    setDraft({
                                        [dateKeys(def).fromKey]: from,
                                        [dateKeys(def).toKey]: to,
                                    })
                            "
                        />
                        <ListFilter
                            v-else-if="usesList(def)"
                            :label="def.label"
                            :options="def.options"
                            :multiple="def.type === 'multi-select'"
                            :placeholder="def.placeholder"
                            :disabled="disabled"
                            :model-value="asList(draft[def.key])"
                            @update:model-value="
                                setDraft({
                                    [def.key]:
                                        def.type === 'multi-select' ? $event : ($event[0] ?? ''),
                                })
                            "
                        />
                        <SelectFilter
                            v-else
                            :name="def.key"
                            :label="def.label"
                            :options="def.options"
                            :placeholder="def.placeholder"
                            :disabled="disabled"
                            :model-value="asString(draft[def.key])"
                            @update:model-value="setDraft({ [def.key]: $event })"
                        />
                    </template>
                </div>

                <div
                    class="border-aq-shell-line flex items-center justify-end gap-2 border-t px-4 py-3"
                >
                    <Button
                        variant="ghost"
                        size="sm"
                        class="h-9 px-3 text-xs"
                        :disabled="disabled"
                        @click="cancel"
                    >
                        Cancel
                    </Button>
                    <Button
                        size="sm"
                        class="h-9 px-4 text-xs"
                        :disabled="disabled || !dirty"
                        @click="commit(draftPatch)"
                    >
                        Apply
                    </Button>
                </div>
            </PopoverContent>
        </Popover>

        <span
            v-for="chip in chips"
            :key="chip.id"
            class="border-aq-shell-line bg-surface-50 text-surface-700 dark:bg-surface-800 dark:text-surface-200 inline-flex h-7 max-w-64 items-center gap-1 rounded-full border pr-1 pl-2.5 text-xs"
        >
            <span class="truncate">{{ chip.label }}</span>
            <button
                type="button"
                :aria-label="`Remove filter ${chip.label}`"
                :disabled="disabled"
                class="text-surface-500 hover:bg-surface-200 hover:text-surface-800 dark:hover:bg-surface-700 dark:hover:text-surface-100 grid size-6 shrink-0 place-items-center rounded-full transition-colors duration-150 motion-reduce:transition-none"
                @click="chip.onRemove()"
            >
                <X class="size-3" aria-hidden="true" />
            </button>
        </span>

        <Button
            v-if="chips.length > 0"
            variant="ghost"
            size="sm"
            class="text-surface-600 dark:text-surface-300 h-7 px-2 text-xs"
            :disabled="disabled"
            @click="commit(blankFilterPatch(defs, state.filters))"
        >
            Clear all
        </Button>
    </div>
</template>
