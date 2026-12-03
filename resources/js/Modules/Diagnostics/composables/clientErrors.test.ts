// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { requestJson } = vi.hoisted(() => ({
    requestJson: vi.fn<(path: string, options: { body: unknown }) => Promise<unknown>>(),
}));

vi.mock('@/lib/http', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/http')>()),
    requestJson,
}));

const load = () => import('./clientErrors');

const failure = (): Error => {
    const error = new TypeError('jane@example.com is not a function');
    error.stack = 'TypeError: jane@example.com\n at x (https://app.test/build/app-Ab12.js:1:2048)';

    return error;
};

beforeEach(() => {
    vi.resetModules();
    requestJson.mockReset();
    requestJson.mockResolvedValue(null);
    window.history.replaceState({}, '', '/leads?search=jane');
});

describe('reportClientError', () => {
    it('sends identifiers and never the message, the stack or the query', async () => {
        const { reportClientError } = await load();

        reportClientError('vue', failure(), 'render function');

        expect(requestJson).toHaveBeenCalledWith('/client-errors', {
            method: 'POST',
            body: {
                kind: 'vue',
                name: 'TypeError',
                path: '/leads',
                info: 'render function',
                source: 'app-Ab12.js:1:2048',
            },
        });
        expect(JSON.stringify(requestJson.mock.calls)).not.toContain('jane');
    });

    it('sends one report for a repeating failure and stops at the cap', async () => {
        const { reportClientError } = await load();

        reportClientError('vue', failure());
        reportClientError('vue', failure());
        expect(requestJson).toHaveBeenCalledTimes(1);

        for (let index = 0; index < 30; index += 1) {
            reportClientError('vue', failure(), `hook ${index}`);
        }

        expect(requestJson).toHaveBeenCalledTimes(10);
    });

    it('keeps a report the network lost and sends it once the connection is back', async () => {
        const { flushClientErrors, reportClientError } = await load();
        requestJson.mockRejectedValueOnce(new TypeError('Failed to fetch'));

        reportClientError('network', failure(), 'visit get');
        await Promise.resolve();
        expect(requestJson).toHaveBeenCalledTimes(1);

        flushClientErrors();
        await Promise.resolve();
        flushClientErrors();

        expect(requestJson).toHaveBeenCalledTimes(2);
        expect(requestJson.mock.calls[1]?.[1].body).toMatchObject({ kind: 'network' });
    });

    it('reports uncaught errors but not a cancelled request', async () => {
        const { installClientErrorReporting } = await load();
        installClientErrorReporting();
        const rejection = (reason: unknown): Event =>
            Object.assign(new Event('unhandledrejection'), { reason });

        window.dispatchEvent(rejection(new DOMException('stopped', 'AbortError')));
        expect(requestJson).not.toHaveBeenCalled();

        window.dispatchEvent(new ErrorEvent('error', { error: new RangeError('x') }));
        expect(requestJson.mock.calls[0]?.[1].body).toMatchObject({
            kind: 'script',
            name: 'RangeError',
        });
    });
});
