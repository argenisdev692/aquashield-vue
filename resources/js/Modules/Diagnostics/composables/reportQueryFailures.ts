/**
 * Reports a query that stayed failed. The screen catches these and offers a
 * retry, so without this an intermittent failure leaves no trace.
 *
 * Register after the retry plugin: while a retry is pending that plugin has
 * already put the previous state back, so only a final failure is seen here.
 */
import type { PiniaColadaPluginContext, UseQueryEntry } from '@pinia/colada';
import { HttpRequestError, PasswordConfirmationRequiredError } from '@/lib/http';
import { reportClientError } from './clientErrors';

/* The session or the permission is the cause, and the screen already says so. */
const EXPECTED_STATUSES: ReadonlySet<number> = new Set([401, 403, 419]);

const FIXED_NAME = /^[a-z]+(-[a-z]+)*$/;

/*
 * Only the first two key segments: later ones carry record ids and whatever the
 * user typed (a search term, an email being checked).
 */
const scopeOf = (entry: UseQueryEntry): string =>
    entry.key
        .slice(0, 2)
        .filter((part): part is string => typeof part === 'string' && FIXED_NAME.test(part))
        .join('/');

export function reportQueryFailures({ queryCache }: PiniaColadaPluginContext): void {
    queryCache.$onAction(({ name, args, after, onError }) => {
        if (name !== 'fetch') {
            return;
        }

        const [entry] = args as [UseQueryEntry];

        const inspect = (): void => {
            const state = entry.state.value;

            if (state.status !== 'error') {
                return;
            }

            const error: unknown = state.error;
            const status = error instanceof HttpRequestError ? error.status : null;

            if (
                (status !== null && EXPECTED_STATUSES.has(status)) ||
                error instanceof PasswordConfirmationRequiredError
            ) {
                return;
            }

            const suffix = status === null ? '' : ` status ${status}`;
            reportClientError('query', error, `query ${scopeOf(entry)}${suffix}`);
        };

        after(inspect);
        onError(inspect);
    });
}
