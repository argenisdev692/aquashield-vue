/**
 * Copy for an Inertia write that failed outside the validation path.
 *
 * Inertia calls `onError` only when the response carries `page.props.errors`
 * (a 422 redirect). Permission, missing-record, session, throttle and server
 * failures arrive through `onHttpException` / `onNetworkError` instead. Without
 * a handler they fall through to Inertia's generic error page — which a dialog
 * hides behind its own overlay — and the control the user acted on stops with
 * no explanation.
 *
 * Returning `false` from either callback cancels Inertia's own handling, so the
 * page keeps the record on screen and renders this copy in place.
 */
/**
 * A handled write never reaches Inertia's global `networkError` event, so it is
 * announced here for diagnostics. An event keeps `lib/` free of module imports.
 */
export const WRITE_NETWORK_FAILURE_EVENT = 'app:write-network-failure';

export const NETWORK_ERROR_COPY =
    'The request could not reach the server. Check your connection and try again.';

/**
 * The three ways an Inertia write can fail, reported as one message. Spread into
 * the visit options of a delete, restore or bulk action.
 */
export function writeFailureHandlers(
    report: (message: string) => void,
    fallback = 'The action could not be completed. Try again.',
) {
    return {
        onError: (errors: Record<string, string>): void => {
            report(Object.values(errors)[0] ?? fallback);
        },
        onHttpException: (response: { status: number }): false => {
            report(httpErrorCopy(response.status));

            return false;
        },
        onNetworkError: (error?: Error): false => {
            // Optional call: there is no event target outside a browser.
            globalThis.dispatchEvent?.(
                new CustomEvent(WRITE_NETWORK_FAILURE_EVENT, { detail: error }),
            );
            report(NETWORK_ERROR_COPY);

            return false;
        },
    };
}

export const INTERRUPTED_COPY =
    'The action was interrupted before the server confirmed it. Check the record before trying again.';

/**
 * `writeFailureHandlers` plus the race it does not cover. Inertia cancels an
 * in-flight write when another visit starts (a sidebar link, browser Back, a
 * table search). The server may or may not have applied it, so silence would be
 * a lie.
 */
export function interruptibleWriteHandlers(report: (message: string) => void, fallback?: string) {
    return {
        ...writeFailureHandlers(report, fallback),
        onCancel: (): void => report(INTERRUPTED_COPY),
    };
}

/**
 * The same, for a form: field errors stay with their fields, so only the
 * failures that carry no field are reported.
 */
export function formFailureHandlers(report: (message: string) => void) {
    const { onHttpException, onNetworkError } = writeFailureHandlers(report);

    return { onHttpException, onNetworkError };
}

export function httpErrorCopy(status: number): string {
    switch (status) {
        case 401:
        case 419:
            return 'Your session expired. Reload the page and sign in again.';
        case 403:
            return 'You no longer have permission to do that. Refresh the page and try again.';
        case 404:
            return 'That record no longer exists. Refresh the list and try again.';
        case 409:
            return 'This record changed in another session. Refresh and try again.';
        case 423:
            return 'Confirm your password to continue.';
        case 429:
            return 'Too many attempts. Wait a minute and try again.';
        default:
            return status >= 500
                ? 'The server could not complete the action. Try again in a moment.'
                : 'The action could not be completed. Try again.';
    }
}
