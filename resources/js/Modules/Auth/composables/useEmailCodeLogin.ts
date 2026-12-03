/**
 * Email-code sign-in for the login card.
 *
 * The server keeps the address in the session between send and verify; the code
 * is never stored here. Each call owns an `AbortController`: a second attempt or
 * unmounting cancels the previous one, so a late response cannot change the step
 * or overwrite a newer error.
 */
import { onScopeDispose, readonly, shallowRef } from 'vue';
import { xsrfToken } from '@/lib/http';

export type EmailCodeStep = 'email' | 'code';

export interface EmailCodeLoginResult {
    redirect: string;
    two_factor: boolean;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null;

const errorMessage = (payload: unknown, status: number): string => {
    // A 5xx body can carry an exception message; it is never shown.
    if (status < 500 && isRecord(payload)) {
        if (isRecord(payload.errors)) {
            for (const value of Object.values(payload.errors)) {
                if (Array.isArray(value) && typeof value[0] === 'string') {
                    return value[0];
                }
            }
        }

        if (typeof payload.message === 'string' && payload.message !== '') {
            return payload.message;
        }
    }

    return status === 429
        ? 'Too many attempts. Wait a minute and try again.'
        : 'The sign-in code could not be processed. Try again.';
};

const transportMessage = (cause: unknown): string =>
    cause instanceof DOMException && cause.name === 'TimeoutError'
        ? 'The request timed out. Check your connection and try again.'
        : 'The network request failed. Check your connection and try again.';

const isLoginResult = (value: unknown): value is EmailCodeLoginResult =>
    isRecord(value) && typeof value.redirect === 'string' && typeof value.two_factor === 'boolean';

const post = (url: string, body: Record<string, string>, signal: AbortSignal): Promise<Response> =>
    fetch(url, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            'X-XSRF-TOKEN': xsrfToken(),
        },
        body: JSON.stringify(body),
        signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
    });

export function useEmailCodeLogin() {
    const step = shallowRef<EmailCodeStep>('email');
    const email = shallowRef('');
    const error = shallowRef<string | null>(null);
    const sending = shallowRef(false);
    const verifying = shallowRef(false);

    let request: AbortController | null = null;

    const abort = (): void => {
        request?.abort();
        request = null;
    };

    onScopeDispose(abort);

    /** Runs one request; resolves null when it was superseded or failed to send. */
    const run = async <T>(
        busy: typeof sending,
        task: (signal: AbortSignal) => Promise<T>,
    ): Promise<T | null> => {
        request?.abort();
        const controller = new AbortController();
        request = controller;
        sending.value = false;
        verifying.value = false;
        busy.value = true;
        error.value = null;

        try {
            const result = await task(controller.signal);

            return controller.signal.aborted ? null : result;
        } catch (cause) {
            if (!controller.signal.aborted) {
                error.value = transportMessage(cause);
            }

            return null;
        } finally {
            if (request === controller) {
                request = null;
                busy.value = false;
            }
        }
    };

    const send = async (address: string): Promise<boolean> => {
        const response = await run(sending, (signal) =>
            post('/login/otp', { email: address }, signal),
        );

        if (response === null) {
            return false;
        }

        if (!response.ok) {
            const payload: unknown = await response.json().catch(() => null);
            error.value = errorMessage(payload, response.status);

            return false;
        }

        email.value = address;
        step.value = 'code';

        return true;
    };

    const verify = async (code: string): Promise<EmailCodeLoginResult | null> => {
        const outcome = await run(verifying, async (signal) => {
            const response = await post('/login/otp/verify', { code }, signal);
            const payload: unknown = await response.json().catch(() => null);

            return { response, payload };
        });

        if (outcome === null) {
            return null;
        }

        if (!outcome.response.ok) {
            error.value = errorMessage(outcome.payload, outcome.response.status);

            return null;
        }

        if (!isLoginResult(outcome.payload)) {
            error.value = 'The server returned an unexpected response.';

            return null;
        }

        return outcome.payload;
    };

    const reset = (): void => {
        abort();
        step.value = 'email';
        email.value = '';
        error.value = null;
        sending.value = false;
        verifying.value = false;
    };

    return {
        step: readonly(step),
        email: readonly(email),
        error: readonly(error),
        sending: readonly(sending),
        verifying: readonly(verifying),
        send,
        verify,
        reset,
    };
}
