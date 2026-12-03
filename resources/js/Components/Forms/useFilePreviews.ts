/**
 * Object URLs for a controlled `File[]`, with lifecycle.
 *
 * `URL.createObjectURL` has no GC: every URL pins its File until revoked. One
 * URL is created per file identity, reused across reorders, revoked when the
 * file is removed, and all are revoked when the owning scope stops.
 */
import { onScopeDispose, shallowRef, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue';

export interface FilePreview {
    file: File;
    url: string;
}

export const isImageFile = (file: File): boolean => file.type.startsWith('image/');

export function useFilePreviews(
    files: MaybeRefOrGetter<readonly File[]>,
    filter: (file: File) => boolean = isImageFile,
): Readonly<Ref<readonly FilePreview[]>> {
    const previews = shallowRef<readonly FilePreview[]>([]);
    const urls = new Map<File, string>();

    watch(
        // A copy, so an in-place push or reorder is tracked too.
        () => [...toValue(files)],
        (current) => {
            const next: FilePreview[] = [];

            for (const file of new Set(current)) {
                if (!filter(file)) {
                    continue;
                }

                const url = urls.get(file) ?? URL.createObjectURL(file);
                urls.set(file, url);
                next.push({ file, url });
            }

            for (const [file, url] of urls) {
                if (!current.includes(file)) {
                    URL.revokeObjectURL(url);
                    urls.delete(file);
                }
            }

            previews.value = next;
        },
        { immediate: true },
    );

    onScopeDispose(() => {
        for (const url of urls.values()) {
            URL.revokeObjectURL(url);
        }

        urls.clear();
    });

    return previews;
}
