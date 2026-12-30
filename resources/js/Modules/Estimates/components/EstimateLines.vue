<script setup lang="ts">
/**
 * The lines of an estimate: add by hand or from the price list, reorder with
 * buttons, remove. Field names are the server's (`items.0.quantity`), so a 422
 * lands on its own input.
 */
import { computed, nextTick, shallowRef, useTemplateRef } from 'vue';
import { Plus } from '@lucide/vue';
import { Button } from '@/Components/ui/button';
import { blankLine, MAX_ITEMS, productLine, type EstimateLine } from '../schemas/estimate';
import EstimateLineRow from './EstimateLineRow.vue';
import PriceListPicker from './PriceListPicker.vue';

const { lines, errorFor, disabled } = defineProps<{
    lines: readonly EstimateLine[];
    errorFor: (path: string) => string | undefined;
    disabled: boolean;
}>();
/**
 * `changed` names the fields that were written (`items.0.unit_price`). It is
 * left out when rows move, because every message then points at another row.
 */
const emit = defineEmits<{ change: [lines: EstimateLine[], changed?: readonly string[]] }>();

const root = useTemplateRef<HTMLElement>('root');
const announcement = shallowRef('');
const full = computed(() => lines.length >= MAX_ITEMS);

let added = 0;

/** A row key for a line that has no server uuid yet. */
const nextKey = (): string => `new-${(added += 1)}`;

const lastSection = (): string => lines.at(-1)?.section ?? '';

const control = (name: string): HTMLElement | null =>
    root.value?.querySelector<HTMLElement>(`[name="${CSS.escape(name)}"]`) ?? null;

/** Adding, moving and removing move focus once the new rows are in the page. */
const focusNext = (name: string): void => void nextTick(() => control(name)?.focus());

const append = (line: EstimateLine): void => {
    announcement.value = `Line ${lines.length + 1} added.`;
    emit('change', [...lines, line], []);
};

const addBlank = (): void => {
    const at = lines.length;
    append(blankLine(nextKey(), lastSection()));
    focusNext(`items.${at}.name`);
};

/* The list gives focus back to its own field when it closes: name the new line instead. */
let pickedAt: number | null = null;

const addProduct = (product: Modules.Estimates.Data.EstimateProductOptionData): void => {
    pickedAt = lines.length;
    append(productLine(nextKey(), product, lastSection()));
};

const focusAfterPick = (): HTMLElement | null => {
    const at = pickedAt;
    pickedAt = null;

    return at === null ? null : control(`items.${at}.quantity`);
};

const update = (index: number, patch: Partial<EstimateLine>): void => {
    emit(
        'change',
        lines.map((line, at) => (at === index ? { ...line, ...patch } : line)),
        Object.keys(patch).map((key) => `items.${index}.${key}`),
    );
};

const move = (index: number, by: -1 | 1): void => {
    const next = [...lines];
    const at = index + by;
    next.splice(at, 0, ...next.splice(index, 1));
    announcement.value = `Line moved to position ${at + 1}.`;
    emit('change', next);

    // The button that was pressed may be disabled in its new place (first or last
    // line): keep focus on the moved line, on the control that still works.
    const up = by === -1 ? at > 0 : at === next.length - 1;
    focusNext(`items.${at}.move-${up ? 'up' : 'down'}`);
};

const remove = (index: number): void => {
    const rest = lines.filter((_, at) => at !== index);
    announcement.value = `Line ${index + 1} removed.`;
    emit('change', rest);
    focusNext(rest.length === 0 ? 'add-line' : `items.${Math.min(index, rest.length - 1)}.name`);
};
</script>

<template>
    <div ref="root" class="flex flex-col gap-4">
        <p role="status" class="sr-only">{{ announcement }}</p>

        <p v-if="lines.length === 0" class="text-surface-600 dark:text-surface-300 text-sm">
            No lines yet. A draft can be saved without them, but not sent.
        </p>
        <ol v-else class="flex flex-col gap-3">
            <EstimateLineRow
                v-for="(line, index) in lines"
                :key="line.key"
                :line="line"
                :index="index"
                :last="index === lines.length - 1"
                :error-for="errorFor"
                :disabled="disabled"
                @update="update(index, $event)"
                @move="move(index, $event)"
                @remove="remove(index)"
            />
        </ol>

        <div class="flex flex-wrap items-end gap-3">
            <div class="w-full sm:w-80">
                <PriceListPicker
                    :disabled="disabled || full"
                    :final-focus="focusAfterPick"
                    @pick="addProduct"
                />
            </div>
            <Button
                name="add-line"
                variant="outline"
                class="h-10"
                :disabled="disabled || full"
                @click="addBlank"
            >
                <Plus class="size-4" aria-hidden="true" />
                Add blank line
            </Button>
            <p v-if="full" class="text-surface-600 dark:text-surface-300 text-sm">
                An estimate holds up to {{ MAX_ITEMS }} lines.
            </p>
        </div>
    </div>
</template>
