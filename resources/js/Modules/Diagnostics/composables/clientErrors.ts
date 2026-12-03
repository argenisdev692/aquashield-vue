/**
 * Tells the server that something failed in the browser. Only identifiers leave:
 * the error class, Vue's hook label, the pathname and the first frame's file and
 * position. Never a message or a stack, which can quote user data.
 *
 * The frame names the hashed chunk, so it identifies the build as well.
 */
import { requestJson } from '@/lib/http';
import { isTransientFailure } from '@/lib/query-retry';

export type ClientErrorKind = Shared.Domain.Enums.ClientErrorKind;

const ENDPOINT = '/client-errors';
/* The server throttles too: this stops a render loop from trying. */
const MAX_REPORTS = 10;
const NAME = /^[A-Za-z]\w{0,79}$/;
const INFO = /^[A-Za-z0-9 _.:/#()-]{1,120}$/;
const FRAME = /([A-Za-z0-9_.-]{1,140}\.js):(\d+):(\d+)/;

const sent = new Set<string>();
/* Reports that could not leave because the connection itself had failed. */
const unsent: Shared.Application.DTOs.ClientErrorReportData[] = [];

const send = (report: Shared.Application.DTOs.ClientErrorReportData): void => {
    // A refused report is dropped: reporting it would loop. One that never
    // arrived is kept until the connection is back.
    requestJson(ENDPOINT, { method: 'POST', body: report }).catch((error: unknown) => {
        if (isTransientFailure(error)) {
            unsent.push(report);
        }
    });
};

/** Call when the connection is known to work again. */
export function flushClientErrors(): void {
    for (const report of unsent.splice(0)) {
        send(report);
    }
}

/* By shape, not `instanceof`: a `DOMException` or a cross-realm error counts. */
const nameOf = (error: unknown): string => {
    const name = typeof error === 'object' && error !== null && 'name' in error ? error.name : null;

    return typeof name === 'string' && NAME.test(name) ? name : 'UnknownError';
};

const sourceOf = (error: unknown): string | null => {
    const frame = error instanceof Error ? FRAME.exec(error.stack ?? '') : null;

    return frame === null ? null : `${frame[1]}:${frame[2]}:${frame[3]}`;
};

export function reportClientError(kind: ClientErrorKind, error: unknown, info?: string): void {
    const report: Shared.Application.DTOs.ClientErrorReportData = {
        kind,
        name: nameOf(error),
        path: window.location.pathname.slice(0, 200),
        info: info !== undefined && INFO.test(info) ? info : null,
        source: sourceOf(error),
    };
    const signature = [report.kind, report.name, report.info, report.source].join('|');

    if (sent.has(signature) || sent.size >= MAX_REPORTS) {
        return;
    }

    sent.add(signature);
    send(report);
}

/** Failures that never reach Vue. Call once, from the app entry. */
export function installClientErrorReporting(): void {
    window.addEventListener('error', (event) => {
        // No error object means a cross-origin script or a browser notice.
        if (event.error !== null && event.error !== undefined) {
            reportClientError('script', event.error);
        }
    });

    window.addEventListener('unhandledrejection', (event) => {
        // A cancelled request is how this app supersedes work.
        if (nameOf(event.reason) !== 'AbortError') {
            reportClientError('promise', event.reason);
        }
    });

    /*
     * A lazy chunk that is gone, usually after a deploy. The page is not reloaded
     * here: that would discard whatever the user was typing.
     */
    window.addEventListener('vite:preloadError', (event) => {
        reportClientError('chunk', event.payload);
    });
}
