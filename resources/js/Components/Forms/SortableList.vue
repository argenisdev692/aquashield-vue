<script setup lang="ts" generic="T extends { id: string | number }">
/**
 * Reorderable list for a client-owned draft (line items, stages) or a small,
 * fully loaded set (a gallery). Never use it on a paginated server list. SortableJS
 * drags with a mouse or a finger; the grip also takes Arrow keys, Home and End, and
 * two buttons serve anyone who cannot drag. `layout="grid"` lays the items out as cards, with the
 * controls under the content and the `actions` slot after the move buttons. `layout="stack"` is for
 * tall items with their own controls (a form section): the grip, the `header` slot and the buttons
 * on top, the content below.
 */
import { computed, nextTick, shallowRef, useId, useTemplateRef, type HTMLAttributes } from 'vue';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, GripVertical } from '@lucide/vue';
import { cn } from '@/lib/utils';
import { useSortableReorder } from './useSortableReorder';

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
    layout?: 'list' | 'grid' | 'stack';
    emptyText?: string;
    label?: string;
    class?: HTMLAttributes['class'];
}>();

const items = defineModel<T[]>('items', { required: true });
defineSlots<{
    default(props: { item: T; index: number }): unknown;
    /** The title line of a `stack` item. */
    header?(props: { item: T; index: number }): unknown;
    /** Extra controls after the move buttons, such as a remove button. */
    actions?(props: { item: T; index: number }): unknown;
}>();

const grid = computed(() => layout === 'grid');
const stack = computed(() => layout === 'stack');
const listElement = useTemplateRef<HTMLElement>('list');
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

useSortableReorder(listElement, items, {
    onMove: (from, to) => void move(from, to),
    disabled: () => disabled,
    handle,
});

const ICON_BUTTON =
    'text-surface-500 hover:text-surface-700 focus-visible:outline-aq-accent dark:text-surface-300 dark:hover:text-surface-0 flex size-7 items-center justify-center rounded-sm transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-30';
</script>

<template>
    <div :class="cn('w-full', className)">
        <ul
            ref="list"
            :aria-label="label"
            :class="
                grid
                    ? 'grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'
                    : stack
                      ? 'flex flex-col gap-4'
                      : 'flex flex-col gap-2'
            "
        >
            <li
                v-for="(item, index) in items"
                :key="item.id"
                data-sortable-item
                :class="
                    cn(
                        'border-surface-300 bg-surface-0 dark:border-surface-700 dark:bg-surface-900 flex items-center rounded-md border transition-colors duration-150',
                        grid && 'flex-wrap gap-2 p-2',
                        stack && 'flex-wrap gap-3 rounded-xl p-4',
                        !grid && !stack && 'gap-3 px-3 py-2',
                        // A stack holds whole forms: dimming them on every save would flash.
                        disabled && !stack && 'opacity-50',
                    )
                "
            >
                <button
                    type="button"
                    data-sortable-handle
                    :disabled="disabled"
                    :class="cn(ICON_BUTTON, 'cursor-grab active:cursor-grabbing')"
                    :aria-label="`Reorder ${nameOf(item)}`"
                    :aria-describedby="instructionsId"
                    title="Drag, or use the arrow keys"
                    @keydown="onKeydown($event, index)"
                >
                    <GripVertical class="size-4" aria-hidden="true" />
                </button>

                <div v-if="stack" class="min-w-0 flex-1">
                    <slot name="header" :item="item" :index="index" />
                </div>
                <div v-else :class="grid ? 'order-first min-w-0 basis-full' : 'min-w-0 flex-1'">
                    <slot :item="item" :index="index" />
                </div>

                <div
                    data-sortable-controls
                    :class="cn('flex shrink-0 items-center gap-0.5', grid && 'ml-auto')"
                >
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

                <div v-if="stack" class="min-w-0 basis-full">
                    <slot :item="item" :index="index" />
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
