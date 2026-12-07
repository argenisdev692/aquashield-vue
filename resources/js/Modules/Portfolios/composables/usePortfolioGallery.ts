/**
 * The gallery of one portfolio: the order the user is arranging, and the three
 * writes the server offers (reorder, upload, remove). The only network boundary
 * of the gallery screens.
 *
 * Every change is written as it is made; there is no draft to save or lose.
 *
 * - The order is derived, never copied: `order` holds the arrangement still on
 *   its way to the server (or `null` for the server's), and `items` applies it
 *   to the images the server sent. That is the optimistic state, and clearing
 *   it is the rollback. A fresh prop never fights a local copy.
 * - Reorders go out one at a time and coalesce. Inertia cancels the visit still
 *   in flight when another starts, and a cancelled request may still reach the
 *   server after its successor, so a second move waits and only the latest
 *   arrangement is sent.
 * - An upload or a removal waits for the gallery to be idle, for the same reason.
 */
import { computed, shallowRef, toValue, type MaybeRefOrGetter } from 'vue';
import { router } from '@inertiajs/vue3';
import { interruptibleWriteHandlers } from '@/lib/inertia-errors';
import { imagesSchema, PORTFOLIO_MAX_IMAGES } from '../schemas/portfolio';

type PortfolioImage = Modules.Portfolios.Data.PortfolioImageData;
type Phase = 'reorder' | 'upload' | 'remove';

/** `id` is the image uuid: the key `SortableList` needs. */
export interface GalleryItem {
    id: string;
    url: string;
}

export function usePortfolioGallery(
    portfolioUuid: MaybeRefOrGetter<string>,
    images: MaybeRefOrGetter<readonly PortfolioImage[]>,
) {
    const order = shallowRef<readonly string[] | null>(null);
    const writing = shallowRef<Phase | null>(null);
    const failure = shallowRef<string | null>(null);
    /** Upload progress in percent while an upload runs. */
    const progress = shallowRef(0);
    let reorderQueued = false;

    const serverItems = computed<GalleryItem[]>(() =>
        toValue(images).map((image) => ({ id: image.uuid, url: image.url })),
    );

    const items = computed<GalleryItem[]>(() => {
        const arranged = order.value;

        if (arranged === null) {
            return serverItems.value;
        }

        const byId = new Map(serverItems.value.map((item) => [item.id, item]));
        const known = arranged.flatMap((id) => byId.get(id) ?? []);
        const placed = new Set(known.map((item) => item.id));

        return [...known, ...serverItems.value.filter((item) => !placed.has(item.id))];
    });

    const remaining = computed(() => Math.max(0, PORTFOLIO_MAX_IMAGES - items.value.length));
    const busy = computed(() => writing.value !== null);

    const base = (): string => `/portfolios/${encodeURIComponent(toValue(portfolioUuid))}/images`;

    const write = (
        phase: Phase,
        send: (options: Parameters<typeof router.put>[2]) => void,
        handlers: {
            onSuccess?: () => void;
            onFinish?: () => void;
            onProgress?: (percent: number) => void;
        },
        fallback: string,
    ): void => {
        writing.value = phase;
        failure.value = null;
        send({
            preserveScroll: true,
            // The details form on the same screen keeps its unsaved draft.
            preserveState: true,
            ...interruptibleWriteHandlers((message) => {
                failure.value = message;
            }, fallback),
            onProgress: (event) => handlers.onProgress?.(event?.percentage ?? 0),
            onSuccess: () => handlers.onSuccess?.(),
            onFinish: () => {
                writing.value = null;
                handlers.onFinish?.();
            },
        });
    };

    const sendOrder = (): void => {
        const ids = items.value.map((item) => item.id);

        write(
            'reorder',
            (options) => router.put(`${base()}/order`, { order: ids }, options),
            {
                onFinish: () => {
                    if (reorderQueued) {
                        reorderQueued = false;
                        sendOrder();

                        return;
                    }

                    // Saved: the props now carry this order. Failed: show the server's.
                    order.value = null;
                },
            },
            'The new order could not be saved. It was put back.',
        );
    };

    /** The new arrangement, from `SortableList`. It shows at once and is saved behind it. */
    const arrange = (next: readonly GalleryItem[]): void => {
        if (writing.value !== null && writing.value !== 'reorder') {
            return;
        }

        order.value = next.map((item) => item.id);

        if (writing.value === 'reorder') {
            reorderQueued = true;

            return;
        }

        sendOrder();
    };

    /**
     * Checks the files against the server's rules, then uploads them. Returns the
     * first problem, or `null` when the upload started.
     */
    const upload = (files: readonly File[]): string | null => {
        if (busy.value || files.length === 0) {
            return null;
        }

        if (files.length > remaining.value) {
            return `Add at most ${remaining.value} more ${remaining.value === 1 ? 'image' : 'images'}.`;
        }

        const checked = imagesSchema.safeParse([...files]);

        if (!checked.success) {
            return checked.error.issues[0]?.message ?? 'Choose JPEG, PNG or WebP images.';
        }

        progress.value = 0;
        write(
            'upload',
            (options) =>
                router.post(base(), { images: [...files] }, { ...options, forceFormData: true }),
            {
                onProgress: (percent) => {
                    progress.value = percent;
                },
            },
            'The images could not be uploaded. Try again.',
        );

        return null;
    };

    const remove = (imageUuid: string, onDone: () => void): void => {
        if (busy.value) {
            return;
        }

        write(
            'remove',
            (options) => router.delete(`${base()}/${encodeURIComponent(imageUuid)}`, options),
            { onSuccess: onDone },
            'The image could not be removed. Try again.',
        );
    };

    return { items, remaining, writing, busy, progress, failure, arrange, upload, remove };
}
