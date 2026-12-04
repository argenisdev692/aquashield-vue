/**
 * The inbox writes, shared by the list and the detail screen. Each one is an
 * Inertia visit that stays on the page and then refreshes the unread badge.
 */
import { readonly, shallowRef } from 'vue';
import { router } from '@inertiajs/vue3';
import { writeFailureHandlers } from '@/lib/inertia-errors';
import { useRefreshUnreadContacts } from './useUnreadContacts';

export interface ContactSupportTarget {
    uuid: string;
    full_name: string;
}

export function useContactSupportActions() {
    const refreshUnread = useRefreshUnreadContacts();

    /* One write at a time; the content stays on screen while it runs. */
    const busy = shallowRef(false);
    const actionError = shallowRef<string | null>(null);

    const pendingDelete = shallowRef<ContactSupportTarget | null>(null);
    const deletePending = shallowRef(false);
    const deleteError = shallowRef<string | null>(null);

    const write = (
        method: 'post' | 'patch',
        url: string,
        data: { uuids: string[] } | { read: boolean } | Record<string, never> = {},
    ): void => {
        if (busy.value) {
            return;
        }

        busy.value = true;
        actionError.value = null;
        router[method](url, data, {
            preserveScroll: true,
            ...writeFailureHandlers((message) => {
                actionError.value = message;
            }),
            onSuccess: refreshUnread,
            onFinish: () => {
                busy.value = false;
            },
        });
    };

    const askDelete = (target: ContactSupportTarget): void => {
        actionError.value = null;
        deleteError.value = null;
        pendingDelete.value = target;
    };

    const cancelDelete = (): void => {
        pendingDelete.value = null;
    };

    /* A refusal stays inside the open dialog, where the user is looking. */
    const confirmDelete = (): void => {
        const target = pendingDelete.value;

        if (target === null || deletePending.value) {
            return;
        }

        deletePending.value = true;
        deleteError.value = null;
        router.delete(`/contact-supports/${target.uuid}`, {
            preserveScroll: true,
            ...writeFailureHandlers((message) => {
                deleteError.value = message;
            }, 'The message could not be deleted. Try again.'),
            onSuccess: () => {
                pendingDelete.value = null;
                refreshUnread();
            },
            onFinish: () => {
                deletePending.value = false;
            },
        });
    };

    return {
        busy: readonly(busy),
        actionError: readonly(actionError),
        pendingDelete: readonly(pendingDelete),
        deletePending: readonly(deletePending),
        deleteError: readonly(deleteError),
        markRead: (uuid: string, read: boolean) =>
            write('patch', `/contact-supports/${uuid}/read`, { read }),
        restore: (uuid: string) => write('patch', `/contact-supports/${uuid}/restore`),
        bulkDelete: (uuids: string[]) => write('post', '/contact-supports/bulk-delete', { uuids }),
        bulkRestore: (uuids: string[]) =>
            write('post', '/contact-supports/bulk-restore', { uuids }),
        askDelete,
        cancelDelete,
        confirmDelete,
    };
}
