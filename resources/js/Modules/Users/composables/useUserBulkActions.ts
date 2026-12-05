/**
 * Bulk operations for the Users table.
 *
 * All five endpoints answer the same `{ updated, skipped }` summary, so the
 * page can report what actually happened instead of assuming every selected row
 * was eligible. The request is a plain JSON call, not an Inertia visit: the
 * table stays mounted and the current URL (filters, sort, page) is preserved.
 * The page owns this composable: the bulk bar unmounts as soon as the reload
 * clears the selection, and a flag it owned would never be released.
 *
 *
 * Feedback is lifted to the page through `onFeedback` for the same reason.
 */
import { readonly, shallowRef } from 'vue';
import { HttpRequestError, requestJson, userMessage } from '@/lib/http';
import { reloadCurrentPage } from '@/lib/visits';

/** Generated from `Modules\Users\Data\BulkSkipData` — never hand-written. */
export type BulkSkip = Modules.Users.Data.BulkSkipData;

/** Generated from `Modules\Users\Data\BulkActionResultData` — never hand-written. */
export type BulkResult = Modules.Users.Data.BulkActionResultData;

export interface BulkFeedback {
    tone: 'success' | 'error';
    message: string;
}

interface BulkRow {
    uuid: string;
}

interface BulkAction {
    singular: string;
    plural: string;
    target: string;
    verb: string;
    pastTense: string;
    failure: string;
}

const ACTIONS = {
    activate: {
        singular: 'account',
        plural: 'accounts',
        target: 'accounts',
        verb: 'activate',
        pastTense: 'activated',
        failure: 'No accounts were activated.',
    },
    suspend: {
        singular: 'account',
        plural: 'accounts',
        target: 'accounts',
        verb: 'suspend',
        pastTense: 'suspended',
        failure: 'No accounts were suspended.',
    },
    assignRole: {
        singular: 'account',
        plural: 'accounts',
        target: 'accounts',
        verb: 'update',
        pastTense: 'updated with the new role',
        failure: 'No accounts were updated.',
    },
    resendInvitations: {
        singular: 'invitation',
        plural: 'invitations',
        target: 'accounts',
        verb: 'send invitations to',
        pastTense: 'sent',
        failure: 'No invitations were sent.',
    },
    delete: {
        singular: 'account',
        plural: 'accounts',
        target: 'accounts',
        verb: 'delete',
        pastTense: 'deleted',
        failure: 'No accounts were deleted.',
    },
    restore: {
        singular: 'account',
        plural: 'accounts',
        target: 'accounts',
        verb: 'restore',
        pastTense: 'restored',
        failure: 'No accounts were restored.',
    },
} as const satisfies Record<string, BulkAction>;

interface UseUserBulkActionsOptions {
    onFeedback?: (feedback: BulkFeedback) => void;
}

const RELOAD_PROPS = [
    'rows',
    'total',
    'currentPage',
    'perPage',
    'filters',
    'activeSuperAdminCount',
];

const isBulkResult = (value: unknown): value is BulkResult =>
    typeof value === 'object' &&
    value !== null &&
    'updated' in value &&
    typeof value.updated === 'number' &&
    'skipped' in value &&
    Array.isArray(value.skipped);

const plural = (count: number, singular: string, pluralForm: string): string =>
    `${count} ${count === 1 ? singular : pluralForm}`;

const skipSuffix = (result: BulkResult): string => {
    if (result.skipped.length === 0) {
        return '';
    }

    const first = result.skipped[0];
    const remaining = result.skipped.length - 1;

    // Say there are more. Reporting only the first reason implied every skip
    // shared it.
    return ` ${result.skipped.length} skipped — ${first.reason}${
        remaining > 0 ? ` (+${remaining} more)` : ''
    }`;
};

const feedbackFor = (result: BulkResult, action: BulkAction): BulkFeedback => {
    const skipped = skipSuffix(result);

    if (result.updated === 0) {
        return { tone: 'error', message: `${action.failure}${skipped}` };
    }

    return {
        tone: 'success',
        message: `${plural(result.updated, action.singular, action.plural)} ${action.pastTense}.${skipped}`,
    };
};

const errorMessage = (cause: unknown, action: BulkAction): string => {
    if (cause instanceof HttpRequestError && cause.status === 429) {
        return 'Too many attempts. Wait a minute and try again.';
    }

    const reason =
        cause instanceof HttpRequestError
            ? (Object.values(cause.fieldErrors)[0] ?? cause.message)
            : userMessage(cause, 'Check the list before trying again.');

    return `Could not ${action.verb} the selected ${action.target}. ${reason}`;
};

export function useUserBulkActions({ onFeedback }: UseUserBulkActionsOptions = {}) {
    const processing = shallowRef(false);

    const done = (): void => {
        processing.value = false;
    };

    // Released when the reload finishes, not when the JSON answer lands: earlier
    // would re-enable the bar against the old selection.
    const reloadTable = (): void => reloadCurrentPage({ only: RELOAD_PROPS, onFinish: done });

    const run = async (
        url: string,
        rows: readonly BulkRow[],
        action: BulkAction,
        extra: Record<string, string> = {},
    ): Promise<void> => {
        // Set synchronously, so a double click cannot post the selection twice.
        if (processing.value || rows.length === 0) {
            return;
        }

        processing.value = true;

        try {
            const payload = await requestJson(url, {
                method: 'POST',
                body: { uuids: rows.map((row) => row.uuid), ...extra },
            });

            // The `{ updated, skipped }` summary IS the result. An unknown body
            // is reported as uncertainty, never as an assumed success.
            onFeedback?.(
                isBulkResult(payload)
                    ? feedbackFor(payload, action)
                    : {
                          tone: 'error',
                          message: `${action.failure} The server did not confirm the result. The table was refreshed — check the rows before retrying.`,
                      },
            );
            reloadTable();
        } catch (cause) {
            onFeedback?.({ tone: 'error', message: errorMessage(cause, action) });
            // The write may have landed before the failure.
            reloadTable();
        }
    };

    return {
        processing: readonly(processing),
        changeStatus: (rows: readonly BulkRow[], status: 'active' | 'suspended') =>
            void run(
                '/users/bulk-status',
                rows,
                status === 'active' ? ACTIONS.activate : ACTIONS.suspend,
                { status },
            ),
        assignRole: (rows: readonly BulkRow[], role: string) =>
            void run('/users/bulk-role', rows, ACTIONS.assignRole, { role }),
        resendInvitations: (rows: readonly BulkRow[]) =>
            void run('/users/bulk-invite', rows, ACTIONS.resendInvitations),
        deleteRows: (rows: readonly BulkRow[]) =>
            void run('/users/bulk-delete', rows, ACTIONS.delete),
        restoreRows: (rows: readonly BulkRow[]) =>
            void run('/users/bulk-restore', rows, ACTIONS.restore),
    };
}
