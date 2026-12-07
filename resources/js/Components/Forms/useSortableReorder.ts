/**
 * Pointer and touch reordering for a keyed list, on SortableJS through VueUse.
 *
 * SortableJS moves the dragged DOM node itself. Vue must stay the owner of the
 * list, so the node is put back at once and the move is handed to the caller,
 * which changes its own data; Vue then renders the new order. The caller keeps
 * the keyboard and button moves, so a drag is never the only way to reorder.
 *
 * Markup contract, inside the container:
 * - `data-sortable-item` on every draggable child;
 * - `data-sortable-handle` on the grip, when `handle` is set;
 * - `data-sortable-controls` on buttons that must click, not drag.
 */
import { toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue';
import { insertNodeAt, removeNode, useSortable } from '@vueuse/integrations/useSortable';

export interface SortableReorderOptions {
    /** Called once per finished drag with the old and the new index. */
    onMove: (from: number, to: number) => void;
    disabled?: MaybeRefOrGetter<boolean>;
    /** Drag from the grip only. */
    handle?: boolean;
}

export function useSortableReorder<T>(
    container: Readonly<Ref<HTMLElement | null | undefined>>,
    list: Ref<T[]>,
    { onMove, disabled = false, handle = false }: SortableReorderOptions,
): void {
    const { option } = useSortable(container, list, {
        animation: 150,
        draggable: '[data-sortable-item]',
        filter: '[data-sortable-controls]',
        // A filtered control still receives its click.
        preventOnFilter: false,
        ...(handle ? { handle: '[data-sortable-handle]' } : {}),
        disabled: toValue(disabled),
        ghostClass: 'opacity-40',
        // The list can mount later (`v-if`), so follow the element.
        watchElement: true,
        onUpdate: ({ item, from, oldIndex, newIndex }) => {
            if (oldIndex === undefined || newIndex === undefined) {
                return;
            }

            removeNode(item);
            insertNodeAt(from, item, oldIndex);

            if (oldIndex !== newIndex) {
                onMove(oldIndex, newIndex);
            }
        },
    });

    watch(
        () => toValue(disabled),
        (next) => option('disabled', next),
    );
}
