<script setup lang="ts" generic="T extends { id: string | number }">
/**
 * Reorderable list for a client-owned draft (line items, stages) or a small,
 * fully loaded set (a gallery). Never use it on a paginated server list. Native
 * drag for the pointer; the grip also takes Arrow keys, Home and End, and two
 * buttons serve touch. `layout="grid"` lays the items out as cards, with the
 * controls under the content and the `actions` slot after the move buttons.
 */
import { computed, nextTick, shallowRef, useId, type HTMLAttributes } from 'vue';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, GripVertical } from '@lucide/vue';
import { cn } from '@/lib/utils';

const {
    itemLabel = undefined,
    disabled = false,
    handle = true,
    layout = 'list',
    emptyText = 'Nothing to sort yet.',
    label = 'Sortable list',
    class: className = undefined,
} = defineProps<{
    itemLabel?: (item: T) => string;
    disabled?: boolean;
    /** Drag from the grip only; `false` makes the whole row draggable. */
    handle?: boolean;
    layout?: 'list' | 'grid';
    emptyText?: string;
    label?: string;
    class?: HTMLAttributes['class'];
}>();

const items = defineModel<T[]>('items', { required: true });
defineSlots<{
    default(props: { item: T; index: number }): unknown;
    /** Extra controls after the move buttons, such as a remove button. */
    actions?(props: { item: T; index: number }): unknown;
}>();

const grid = computed(() => layout === 'grid');
const dragged = shallowRef<string | number | null>(null);
const over = shallowRef<string | number | null>(null);
const announcement = shallowRef('');
const instructionsId = useId();

const nameOf = (item: T): string => itemLabel?.(item) ?? `Item ${items.value.indexOf(item) + 1}`;

const move = async (from: number, to: number): Promise<void> => {
    const item = items.value[from];

    if (disabled || item === undefined || from === to || to < 0 || to >= items.value.length) {
        return;
    }

    const next = [...items.value];
    next.splice(from, 1);
    next.splice(to, 0, item);
    const focused = document.activeElement;
    announcement.value = `Moved ${nameOf(item)} to position ${to + 1} of ${next.length}.`;
    items.value = next;

    // Moving a DOM node drops its focus; give it back to the control used.
    await nextTick();

    if (focused instanceof HTMLElement && focused.isConnected) {
        focused.focus();
    }
};

const onKeydown = (event: KeyboardEvent, index: number): void => {
    const targets: Record<string, number> = {
        ArrowUp: index - 1,
        ArrowDown: index + 1,
        ...(grid.value ? { ArrowLeft: index - 1, ArrowRight: index + 1 } : {}),
        Home: 0,
        End: items.value.length - 1,
    };
    const target = targets[event.key];

    if (target !== undefined) {
        event.preventDefault();
        void move(index, target);
    }
};

const onDragStart = (event: DragEvent, id: string | number): void => {
    dragged.value = id;

    if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = 'move';
        event.dataTransfer.setData('text/plain', String(id));
    }
};

/* Both `dragenter` and `dragover` must be cancelled for the item to accept a drop. */
const onDragOver = (event: DragEvent, id: string | number): void => {
    if (!disabled && dragged.value !== null) {
        event.preventDefault();

        if (event.dataTransfer) {
            event.dataTransfer.dropEffect = 'move';
        }

        over.value = id;
    }
};

const endDrag = (): void => {
    dragged.value = null;
    over.value = null;
};

const onDrop = (event: DragEvent, index: number): void => {
    if (dragged.value !== null) {
        event.preventDefault();
        void move(
            items.value.findIndex((item) => item.id === dragged.value),
            index,
        );
    }

    endDrag();
};

const ICON_BUTTON =
    'text-surface-500 hover:text-surface-700 focus-visible:outline-aq-accent dark:text-surface-300 dark:hover:text-surface-0 flex size-7 items-center justify-center rounded-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-30';
</script>

<template>
    <div :class="cn('w-full', className)">
        <ul
            :aria-label="label"
            :class="
                grid
                    ? 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'
                    : 'flex flex-col gap-2'
            "
        >
            <li
                v-for="(item, index) in items"
                :key="item.id"
                :draggable="!disabled && !handle"
                :class="
                    cn(
                        'border-surface-300 bg-surface-0 dark:border-surface-700 dark:bg-surface-900 flex items-center rounded-md border transition-colors duration-150',
                        grid ? 'flex-wrap gap-2 p-2' : 'gap-3 px-3 py-2',
                        dragged === item.id && 'opacity-50',
                        over === item.id && 'border-aq-accent',
                        disabled && 'opacity-50',
                    )
                "
                @dragstart="onDragStart($event, item.id)"
                @dragenter="onDragOver($event, item.id)"
                @dragover="onDragOver($event, item.id)"
                @drop="onDrop($event, index)"
                @dragend="endDrag"
            >
                <button
                    type="button"
                    :draggable="!disabled && handle"
                    :disabled="disabled"
                    :class="cn(ICON_BUTTON, 'cursor-grab active:cursor-grabbing')"
                    :aria-label="`Reorder ${nameOf(item)}`"
                    :aria-describedby="instructionsId"
                    title="Drag, or use the arrow keys"
                    @keydown="onKeydown($event, index)"
                >
                    <GripVertical class="size-4" aria-hidden="true" />
                </button>

                <div :class="grid ? 'order-first min-w-0 basis-full' : 'min-w-0 flex-1'">
                    <slot :item="item" :index="index" />
                </div>

                <div :class="cn('flex shrink-0 items-center gap-0.5', grid && 'ml-auto')">
                    <button
                        type="button"
                        :class="ICON_BUTTON"
                        :disabled="disabled || index === 0"
                        :aria-label="`Move ${nameOf(item)} ${grid ? 'earlier' : 'up'}`"
                        @click="move(index, index - 1)"
                    >
                        <component
                            :is="grid ? ArrowLeft : ArrowUp"
                            class="size-3.5"
                            aria-hidden="true"
                        />
                    </button>
                    <button
                        type="button"
                        :class="ICON_BUTTON"
                        :disabled="disabled || index === items.length - 1"
                        :aria-label="`Move ${nameOf(item)} ${grid ? 'later' : 'down'}`"
                        @click="move(index, index + 1)"
                    >
                        <component
                            :is="grid ? ArrowRight : ArrowDown"
                            class="size-3.5"
                            aria-hidden="true"
                        />
                    </button>
                    <slot name="actions" :item="item" :index="index" />
                </div>
            </li>
        </ul>

        <p
            v-if="items.length === 0"
            class="text-surface-500 dark:text-surface-300 py-6 text-center text-sm"
        >
            {{ emptyText }}
        </p>
        <p :id="instructionsId" class="sr-only">
            Press {{ grid ? 'an arrow key' : 'Arrow Up or Arrow Down' }} to move an item. Home and
            End move it to the start or end of the list.
        </p>
        <p class="sr-only" aria-live="polite">{{ announcement }}</p>
    </div>
</template>
