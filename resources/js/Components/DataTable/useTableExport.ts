/**
 * Download an export without leaving the SPA: a newer request aborts the older
 * one, and unmounting aborts whatever is in flight.
 */
import { onScopeDispose, readonly, shallowRef, type Ref } from 'vue';
import { downloadFile, HttpRequestError } from '@/lib/http';

export function useTableExport(): {
    exporting: Readonly<Ref<string | null>>;
    error: Readonly<Ref<string | null>>;
    download: (href: string, format: string) => Promise<void>;
} {
    const exporting = shallowRef<string | null>(null);
    const error = shallowRef<string | null>(null);
    let active: AbortController | null = null;

    onScopeDispose(() => {
        active?.abort();
        active = null;
    });

    const save = (blob: Blob, filename: string): void => {
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = filename;
        anchor.rel = 'noopener';
        document.body.append(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
    };

    const download = async (href: string, format: string): Promise<void> => {
        const controller = new AbortController();
        active?.abort();
        active = controller;
        error.value = null;
        exporting.value = format;

        try {
            const file = await downloadFile(href, controller.signal);
            save(file.blob, file.filename ?? `export.${format}`);
        } catch (cause) {
            if (!(cause instanceof DOMException && cause.name === 'AbortError')) {
                error.value =
                    cause instanceof HttpRequestError
                        ? cause.message
                        : 'The export could not be generated. Try again.';
            }
        } finally {
            if (active === controller) {
                active = null;
                exporting.value = null;
            }
        }
    };

    return { exporting: readonly(exporting), error: readonly(error), download };
}
