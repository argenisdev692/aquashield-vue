<script setup lang="ts">
/**
 * The lines of an invoice: they start as the estimate's and can be changed to
 * what was done. Field names are the server's (`items.0.quantity`), so a 422
 * lands on its own input.
 */
import { computed, nextTick, shallowRef, useTemplateRef } from 'vue';
import { Plus } from '@lucide/vue';
import { Button } from '@/Components/ui/button';
import { blankLine, MAX_ITEMS, type InvoiceLine } from '../schemas/invoice';
import InvoiceLineRow from './InvoiceLineRow.vue';

const { lines, errorFor, disabled } = defineProps<{
    lines: readonly InvoiceLine[];
    errorFor: (path: string) => string | undefined;
    disabled: boolean;
}>();
/**
 * `changed` names the fields that were written (`items.0.rate`). It is left out
 * when rows move, because every message then points at another row.
 */
const emit = defineEmits<{ change: [lines: InvoiceLine[], changed?: readonly string[]] }>();

const root = useTemplateRef<HTMLElement>('root');
const announcement = shallowRef('');
const full = computed(() => lines.length >= MAX_ITEMS);

let added = 0;

/** A row key for a line that has no server uuid yet. */
const nextKey = (): string => `new-${(added += 1)}`;

/** Adding, moving and removing move focus once the new rows are in the page. */
const focusNext = (name: string): void =>
    void nextTick(() =>
        root.value?.querySelector<HTMLElement>(`[name="${CSS.escape(name)}"]`)?.focus(),
    );

const add = (): void => {
    const at = lines.length;
    announcement.value = `Line ${at + 1} added.`;
    emit('change', [...lines, blankLine(nextKey())], []);
    focusNext(`items.${at}.service_name`);
};

const update = (index: number, patch: Partial<InvoiceLine>): void => {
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

    // The button that was pressed may be disabled in its new place: keep focus on
    // the moved line, on the control that still works.
    const up = by === -1 ? at > 0 : at === next.length - 1;
    focusNext(`items.${at}.move-${up ? 'up' : 'down'}`);
};

const remove = (index: number): void => {
    const rest = lines.filter((_, at) => at !== index);
    announcement.value = `Line ${index + 1} removed.`;
    emit('change', rest);
    focusNext(
        rest.length === 0 ? 'add-line' : `items.${Math.min(index, rest.length - 1)}.service_name`,
    );
};
</script>

<template>
    <div ref="root" class="flex flex-col gap-4">
        <p role="status" class="sr-only">{{ announcement }}</p>

        <p v-if="lines.length === 0" class="text-surface-600 dark:text-surface-300 text-sm">
            No lines yet. A draft can be saved without them, but not sent.
        </p>
        <ol v-else class="flex flex-col gap-3">
            <InvoiceLineRow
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

        <div class="flex flex-wrap items-center gap-3">
            <Button name="add-line" variant="outline" :disabled="disabled || full" @click="add">
                <Plus class="size-4" aria-hidden="true" />
                Add line
            </Button>
            <p v-if="full" class="text-surface-600 dark:text-surface-300 text-sm">
                An invoice holds up to {{ MAX_ITEMS }} lines.
            </p>
        </div>
    </div>
</template>
