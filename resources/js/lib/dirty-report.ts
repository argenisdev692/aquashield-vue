/** Tell the Studio's navigation guard whether this card holds an unsaved draft. */
import { onBeforeUnmount, watch } from 'vue';

export function useDirtyReport(isDirty: () => boolean, report: (dirty: boolean) => void): void {
    watch(isDirty, report, { immediate: true });
    // `emit` is ignored once the component is unmounted, so report before.
    onBeforeUnmount(() => report(false));
}
