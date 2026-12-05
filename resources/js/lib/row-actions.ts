/**
 * Row menus with a stable `actions` prop.
 *
 * Calling a builder in the template hands every row menu a new array on every
 * table render (a pending flag is enough), so all of them re-render. Here the
 * arrays are rebuilt only when the rows, or something the builder reads, change.
 *
 * The builder must depend on reactive state only: an answer that changes with
 * the clock would be cached.
 */
import { computed, unref, type MaybeRef } from 'vue';

export function useStableRowActions<Row extends object, Action>(
    rows: () => MaybeRef<readonly Row[]>,
    build: (row: Row) => Action[],
): (row: Row) => Action[] {
    const byRow = computed(() => new Map(unref(rows()).map((row) => [row, build(row)])));

    return (row) => byRow.value.get(row) ?? build(row);
}
