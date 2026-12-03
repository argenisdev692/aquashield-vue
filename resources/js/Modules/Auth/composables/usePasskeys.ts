import { onScopeDispose, readonly, shallowRef } from 'vue';
import { router } from '@inertiajs/vue3';
import { HttpRequestError, PasswordConfirmationRequiredError, requestJson } from '@/lib/http';
import {
    isWebAuthnSupported,
    parseRegistrationOptions,
    parseVerificationOptions,
    serialiseAssertion,
    serialiseAttestation,
} from '@/lib/webauthn';

/**
 * Passkey management for the account screen.
 *
 * Registration, deletion and the step-up confirmation are three different
 * package endpoints, but one class of failure matters to the screen: a stale
 * `password.confirm`. That becomes `password-required`, which the caller turns
 * into the confirmation dialog instead of a dead end.
 *
 * The list itself is an Inertia prop; after a mutation this hook reloads only
 * the three props that change, so the page never keeps a second copy.
 * A second action or leaving the page aborts the ceremony in flight.
 */

export type PasskeyErrorCode =
    'password-required' | 'unsupported' | 'cancelled' | 'validation' | 'network';

export class PasskeyError extends Error {
    readonly code: PasskeyErrorCode;
    readonly fieldErrors: Readonly<Record<string, string>>;

    constructor(
        message: string,
        code: PasskeyErrorCode = 'network',
        fieldErrors: Record<string, string> = {},
    ) {
        super(message);
        this.name = 'PasskeyError';
        this.code = code;
        this.fieldErrors = fieldErrors;
    }
}

const UNSUPPORTED =
    'This browser or address does not support passkeys. They need HTTPS or localhost.';

const describe = (error: unknown): PasskeyError => {
    if (error instanceof DOMException) {
        switch (error.name) {
            case 'NotAllowedError':
            case 'AbortError':
                return new PasskeyError(
                    'The passkey prompt was cancelled or timed out.',
                    'cancelled',
                );
            case 'InvalidStateError':
                return new PasskeyError(
                    'This device already has a passkey for your account.',
                    'validation',
                );
            case 'SecurityError':
                return new PasskeyError(UNSUPPORTED, 'unsupported');
        }
    }

    if (error instanceof Error && error.message !== '') {
        return new PasskeyError(error.message);
    }

    return new PasskeyError('The passkey request could not be completed. Try again.');
};

export const toPasskeyError = (caught: unknown): PasskeyError => {
    if (caught instanceof PasskeyError) {
        return caught;
    }

    if (caught instanceof PasswordConfirmationRequiredError) {
        return new PasskeyError(caught.message, 'password-required');
    }

    if (caught instanceof HttpRequestError) {
        return new PasskeyError(
            caught.fieldErrors.name ?? caught.fieldErrors.credential ?? caught.message,
            Object.keys(caught.fieldErrors).length > 0 ? 'validation' : 'network',
            caught.fieldErrors,
        );
    }

    return describe(caught);
};

const reloadSecurityProps = (): void => {
    router.reload({ only: ['passkeys', 'passkeysCount', 'passkeyPrompt', 'flash'] });
};

export function usePasskeys() {
    const supported = isWebAuthnSupported();
    const adding = shallowRef(false);
    const removingId = shallowRef<number | null>(null);
    const confirming = shallowRef(false);

    // A late answer must not reload props for a page the visitor has left.
    let request: AbortController | null = null;
    onScopeDispose(() => {
        request?.abort();
        request = null;
    });

    const begin = (): AbortController => {
        request?.abort();
        request = new AbortController();

        return request;
    };

    const add = async (name: string): Promise<void> => {
        if (!supported) {
            throw new PasskeyError(UNSUPPORTED, 'unsupported');
        }

        const controller = begin();
        adding.value = true;

        try {
            const options = parseRegistrationOptions(
                await requestJson('/user/passkeys/options', { signal: controller.signal }),
            );

            if (options === null) {
                throw new PasskeyError('The server returned an unexpected passkey challenge.');
            }

            let credential: Credential | null;

            try {
                credential = await navigator.credentials.create({
                    publicKey: options,
                    signal: controller.signal,
                });
            } catch (caught) {
                throw describe(caught);
            }

            if (!(credential instanceof PublicKeyCredential)) {
                throw new PasskeyError('The authenticator did not return a passkey.');
            }

            let serialised: Record<string, unknown>;

            try {
                serialised = serialiseAttestation(credential);
            } catch (caught) {
                throw describe(caught);
            }

            await requestJson('/user/passkeys', {
                method: 'POST',
                body: { name, credential: serialised },
                signal: controller.signal,
            });

            if (!controller.signal.aborted) {
                reloadSecurityProps();
            }
        } catch (caught) {
            throw toPasskeyError(caught);
        } finally {
            if (request === controller) {
                request = null;
                adding.value = false;
            }
        }
    };

    const remove = async (id: number): Promise<void> => {
        const controller = begin();
        removingId.value = id;

        try {
            await requestJson(`/user/passkeys/${id}`, {
                method: 'DELETE',
                signal: controller.signal,
            });

            if (!controller.signal.aborted) {
                reloadSecurityProps();
            }
        } catch (caught) {
            throw toPasskeyError(caught);
        } finally {
            if (request === controller) {
                request = null;
                removingId.value = null;
            }
        }
    };

    /** Satisfy `password.confirm` with the password typed into the gate. */
    const confirmPassword = async (password: string): Promise<void> => {
        await requestJson('/user/confirm-password', {
            method: 'POST',
            body: { password },
        });
    };

    /**
     * Satisfy the same gate with a passkey. `laravel/passkeys` calls
     * `$session->passwordConfirmed()` after a valid assertion, so the parked
     * action resumes exactly as it does after a password.
     */
    const confirmWithPasskey = async (): Promise<void> => {
        if (!supported) {
            throw new PasskeyError(UNSUPPORTED, 'unsupported');
        }

        const controller = begin();
        confirming.value = true;

        try {
            const options = parseVerificationOptions(
                await requestJson('/passkeys/confirm/options', { signal: controller.signal }),
            );

            if (options === null) {
                throw new PasskeyError('The server returned an unexpected passkey challenge.');
            }

            let credential: Credential | null;

            try {
                credential = await navigator.credentials.get({
                    publicKey: options,
                    signal: controller.signal,
                });
            } catch (caught) {
                throw describe(caught);
            }

            if (credential === null) {
                throw new PasskeyError('The passkey prompt was dismissed.', 'cancelled');
            }

            if (!(credential instanceof PublicKeyCredential)) {
                throw new PasskeyError('The authenticator did not return a passkey.');
            }

            let serialised: Record<string, unknown>;

            try {
                serialised = serialiseAssertion(credential);
            } catch (caught) {
                throw describe(caught);
            }

            await requestJson('/passkeys/confirm', {
                method: 'POST',
                body: { credential: serialised },
                signal: controller.signal,
            });
        } catch (caught) {
            throw toPasskeyError(caught);
        } finally {
            if (request === controller) {
                request = null;
                confirming.value = false;
            }
        }
    };

    return {
        supported,
        adding: readonly(adding),
        removingId: readonly(removingId),
        confirming: readonly(confirming),
        add,
        remove,
        confirmPassword,
        confirmWithPasskey,
    };
}
