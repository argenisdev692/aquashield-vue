/**
 * Delete, restore and bulk writes of one resource (customers, properties,
 * claims, estimates, invoices), shared by its list and its record screen. One
 * write at a time: a second visit would cancel the first.
 */
import { shallowRef } from 'vue';
import { router } from '@inertiajs/vue3';
import { interruptibleWriteHandlers } from '@/lib/inertia-errors';

export interface RecordRef {
    uuid: string;
    name: string;
}

type RecordBase = '/customers' | '/properties' | '/claims' | '/estimates' | '/invoices';

export function useRecordActions(base: RecordBase, singular: string) {
    const writing = shallowRef(false);
    const writeError = shallowRef<string | null>(null);
    const pendingDelete = shallowRef<RecordRef | null>(null);
    const deletePending = shallowRef(false);
    const deleteError = shallowRef<string | null>(null);

    const write = (method: 'post' | 'patch', url: string, data: { uuids?: string[] }): void => {
        if (writing.value || deletePending.value) {
            return;
        }

        writing.value = true;
        writeError.value = null;
        router[method](url, data, {
            preserveScroll: true,
            ...interruptibleWriteHandlers((message) => {
                writeError.value = message;
            }),
            onFinish: () => {
                writing.value = false;
            },
        });
    };

    const askDelete = (record: RecordRef): void => {
        writeError.value = null;
        deleteError.value = null;
        pendingDelete.value = record;
    };

    const cancelDelete = (): void => {
        pendingDelete.value = null;
    };

    const confirmDelete = (): void => {
        const target = pendingDelete.value;

        if (target === null || deletePending.value || writing.value) {
            return;
        }

        deletePending.value = true;
        deleteError.value = null;
        router.delete(`${base}/${target.uuid}`, {
            preserveScroll: true,
            ...interruptibleWriteHandlers((message) => {
                deleteError.value = message;
            }, `The ${singular} could not be deleted. Try again.`),
            onSuccess: () => {
                pendingDelete.value = null;
            },
            onFinish: () => {
                deletePending.value = false;
            },
        });
    };

    return {
        writing,
        writeError,
        pendingDelete,
        deletePending,
        deleteError,
        askDelete,
        cancelDelete,
        confirmDelete,
        restore: (uuid: string): void => write('patch', `${base}/${uuid}/restore`, {}),
        bulk: (action: 'bulk-delete' | 'bulk-restore', rows: readonly { uuid: string }[]): void =>
            write('post', `${base}/${action}`, { uuids: rows.map((row) => row.uuid) }),
    };
}
