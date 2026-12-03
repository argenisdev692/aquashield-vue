/**
 * Close policy for a form overlay: never while the request is in flight, and
 * only after confirmation when the draft would be lost.
 */
import { shallowRef, type Ref } from 'vue';

export function useDirtyClose(options: {
    processing: () => boolean;
    isDirty: () => boolean;
    close: () => void;
}): {
    confirmOpen: Ref<boolean>;
    requestClose: () => void;
    discard: () => void;
} {
    const confirmOpen = shallowRef(false);

    return {
        confirmOpen,
        requestClose: () => {
            if (options.processing()) {
                return;
            }

            if (options.isDirty()) {
                confirmOpen.value = true;

                return;
            }

            options.close();
        },
        discard: () => {
            confirmOpen.value = false;
            options.close();
        },
    };
}
