/**
 * Two-factor management for the account screen.
 *
 * Fortify owns every write and Inertia props own the enabled/confirmed flags.
 * The QR code, the setup key and the recovery codes are secrets behind `password.confirm`, so
 * they live in local refs that are cleared on purpose, never in a query cache.
 * A gate that has expired surfaces as `password-required`, which the screen
 * turns into a password dialog.
 */
import { onScopeDispose, readonly, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue';
import { router } from '@inertiajs/vue3';
import {
    HttpRequestError,
    PasswordConfirmationRequiredError,
    requestJson as browserRequestJson,
    type JsonRequestOptions,
} from '@/lib/http';

export type TwoFactorErrorCode = 'password-required' | 'validation' | 'network';

export class TwoFactorError extends Error {
    readonly code: TwoFactorErrorCode;
    readonly fieldErrors: Readonly<Record<string, string>>;

    constructor(
        message: string,
        code: TwoFactorErrorCode = 'network',
        fieldErrors: Record<string, string> = {},
    ) {
        super(message);
        this.name = 'TwoFactorError';
        this.code = code;
        this.fieldErrors = fieldErrors;
    }
}

export const toTwoFactorError = (error: unknown): TwoFactorError => {
    if (error instanceof TwoFactorError) {
        return error;
    }

    return new TwoFactorError('Something went wrong. Reload the page and try again.');
};

const requestJson = async (path: string, options: JsonRequestOptions = {}): Promise<unknown> => {
    try {
        return await browserRequestJson(path, options);
    } catch (caught) {
        if (caught instanceof PasswordConfirmationRequiredError) {
            throw new TwoFactorError(caught.message, 'password-required');
        }

        if (caught instanceof HttpRequestError) {
            throw new TwoFactorError(
                caught.fieldErrors.password ?? caught.fieldErrors.code ?? caught.message,
                Object.keys(caught.fieldErrors).length > 0 ? 'validation' : 'network',
                { ...caught.fieldErrors },
            );
        }

        throw toTwoFactorError(caught);
    }
};

const toDataUrl = (svg: string): string => {
    let binary = '';

    for (const byte of new TextEncoder().encode(svg)) {
        binary += String.fromCharCode(byte);
    }

    return `data:image/svg+xml;base64,${btoa(binary)}`;
};

const fetchQr = async (signal: AbortSignal): Promise<string> => {
    const payload = await requestJson('/user/two-factor-qr-code', { signal });

    if (
        typeof payload !== 'object' ||
        payload === null ||
        !('svg' in payload) ||
        typeof payload.svg !== 'string' ||
        payload.svg === ''
    ) {
        throw new TwoFactorError('The QR code response was not valid.');
    }

    return toDataUrl(payload.svg);
};

const fetchRecoveryCodes = async (signal: AbortSignal): Promise<string[]> => {
    const payload = await requestJson('/user/two-factor-recovery-codes', { signal });

    if (
        !Array.isArray(payload) ||
        payload.length === 0 ||
        !payload.every((code): code is string => typeof code === 'string')
    ) {
        throw new TwoFactorError('No recovery codes were returned.');
    }

    return payload;
};

/** The QR code as text, for a reader or a device that cannot scan it. */
const fetchSetupKey = async (signal: AbortSignal): Promise<string> => {
    const payload = await requestJson('/user/two-factor-secret-key', { signal });

    if (
        typeof payload !== 'object' ||
        payload === null ||
        !('secretKey' in payload) ||
        typeof payload.secretKey !== 'string' ||
        payload.secretKey === ''
    ) {
        throw new TwoFactorError('The setup key response was not valid.');
    }

    return payload.secretKey;
};

/** One secret read: a newer call, a clear or leaving the page supersedes it. */
function useSecret<T>(read: (signal: AbortSignal) => Promise<T>) {
    const data = shallowRef<T | null>(null);
    const error = shallowRef<TwoFactorError | null>(null);
    const loading = shallowRef(false);
    let controller: AbortController | null = null;

    const clear = (): void => {
        controller?.abort();
        controller = null;
        data.value = null;
        error.value = null;
        loading.value = false;
    };

    const load = async (): Promise<void> => {
        clear();
        const current = new AbortController();
        controller = current;
        loading.value = true;

        try {
            const result = await read(current.signal);

            if (!current.signal.aborted) {
                data.value = result;
            }
        } catch (caught) {
            if (current.signal.aborted) {
                return;
            }

            error.value = toTwoFactorError(caught);
            throw error.value;
        } finally {
            if (controller === current) {
                loading.value = false;
            }
        }
    };

    onScopeDispose(clear);

    return { data, error, loading, load, clear };
}

export function useTwoFactorSettings(options: {
    enabled: MaybeRefOrGetter<boolean>;
    confirmed: MaybeRefOrGetter<boolean>;
}) {
    const qr = useSecret(fetchQr);
    const recovery = useSecret(fetchRecoveryCodes);
    const setupKey = useSecret(fetchSetupKey);
    const actionPending = shallowRef(false);

    watch(
        () => toValue(options.enabled) && !toValue(options.confirmed),
        (setup) => {
            if (setup) {
                // The failure is shown from `qr.error`.
                qr.load().catch(() => undefined);
            } else {
                qr.clear();
                setupKey.clear();
            }
        },
        { immediate: true },
    );

    watch(
        () => toValue(options.enabled),
        (enabled) => {
            if (!enabled) {
                recovery.clear();
            }
        },
    );

    const reloadSecurityProps = (): void => {
        router.reload({
            only: ['user', 'twoFactorEnabled', 'twoFactorConfirmed', 'status', 'flash'],
        });
    };

    // One security write at a time.
    const act = async (write: () => Promise<void>): Promise<void> => {
        if (actionPending.value) {
            throw new TwoFactorError('Another security change is still in progress.');
        }

        actionPending.value = true;

        try {
            await write();
        } finally {
            actionPending.value = false;
        }
    };

    const post = (path: string, body?: unknown, method: 'POST' | 'DELETE' = 'POST') =>
        requestJson(path, { method, body });

    return {
        qrDataUrl: readonly(qr.data),
        qrLoading: readonly(qr.loading),
        qrError: qr.error,
        setupKey: readonly(setupKey.data),
        setupKeyLoading: readonly(setupKey.loading),
        loadSetupKey: setupKey.load,
        recoveryCodes: recovery.data,
        recoveryLoading: readonly(recovery.loading),
        recoveryError: recovery.error,
        actionPending: readonly(actionPending),
        enable: () =>
            act(async () => {
                await post('/user/two-factor-authentication');
                reloadSecurityProps();
            }),
        disable: () =>
            act(async () => {
                await post('/user/two-factor-authentication', undefined, 'DELETE');
                qr.clear();
                setupKey.clear();
                recovery.clear();
                reloadSecurityProps();
            }),
        confirm: (code: string) =>
            act(async () => {
                await post('/user/confirmed-two-factor-authentication', { code });
                reloadSecurityProps();
            }),
        regenerateRecoveryCodes: () =>
            act(async () => {
                await post('/user/two-factor-recovery-codes');
                /*
                 * The old codes are revoked now, so they leave the screen first.
                 * The POST has no body: the read is the only source of the new
                 * ones, and its failure must fail this action.
                 */
                await recovery.load();
            }),
        confirmPassword: async (password: string): Promise<void> => {
            await post('/user/confirm-password', { password });
        },
        loadRecoveryCodes: recovery.load,
        refreshQr: qr.load,
    };
}
