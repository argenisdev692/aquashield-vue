import { router } from '@inertiajs/vue3';
import { useQueryCache } from '@pinia/colada';
import { z } from 'zod';
import { writeFailureHandlers } from '@/lib/inertia-errors';
import { clearClientState } from '@/lib/session-teardown';

export interface LogoutOptions {
    /** The sign out did not happen. Without it Inertia's own handling applies. */
    onFailure?: () => void;
}

/**
 * Sign out through one path.
 *
 * The query cache is emptied before the visit: Inertia keeps the SPA mounted
 * during `/logout`, so an unmount-only cleanup would never run and the next
 * actor on a shared browser could read the previous actor's cached rows
 * (OWASP A07 — session teardown).
 */
export function useLogout(endpoint = '/logout'): (options?: LogoutOptions) => void {
    const queryCache = useQueryCache();

    return ({ onFailure } = {}): void => {
        clearClientState(queryCache);
        router.clearHistory();

        if (onFailure === undefined) {
            router.post(endpoint);

            return;
        }

        const failures = writeFailureHandlers(() => onFailure());

        router.post(
            endpoint,
            {},
            {
                ...failures,
                onCancel: () => onFailure(),
                onHttpException: (response: { status: number }): false => {
                    // The session is already gone, which is what was asked for.
                    if (response.status === 401 || response.status === 419) {
                        window.location.assign('/login');

                        return false;
                    }

                    return failures.onHttpException(response);
                },
            },
        );
    };
}

/**
 * Client mirror of the server password rule in
 * `App\Actions\Fortify\PasswordValidationRules`.
 *
 * The server is authoritative; this copy exists only so the browser can fail
 * fast and show the same hint. Keep the two numbers in lockstep — a mismatch
 * is a UX bug, not a security hole, because Fortify validates every write.
 */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 15;

export const PASSWORD_HINT = `Use ${PASSWORD_MIN_LENGTH} to ${PASSWORD_MAX_LENGTH} characters.`;

export const passwordSchema = z
    .string()
    .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters`)
    .max(PASSWORD_MAX_LENGTH, `Use at most ${PASSWORD_MAX_LENGTH} characters`);

/**
 * Status keys Fortify flashes after its redirect responses. The server owns
 * the keys; this map is presentation only. Any other status is already
 * app-authored copy (the module controllers flash full sentences), so it is
 * shown unchanged instead of being replaced by a generic fallback.
 */
const FORTIFY_STATUS_MESSAGES: Readonly<Record<string, string>> = {
    'profile-information-updated': 'Profile updated.',
    'password-updated': 'Password updated.',
    'two-factor-authentication-enabled':
        'Two-factor authentication enabled. Scan the QR code, then confirm the six-digit code.',
    'two-factor-authentication-confirmed': 'Two-factor authentication confirmed.',
    'two-factor-authentication-disabled': 'Two-factor authentication disabled.',
    'recovery-codes-generated': 'New recovery codes generated. Store them somewhere safe.',
    'profile-photo-updated': 'Profile photo updated.',
    'profile-photo-removed': 'Profile photo removed.',
};

export const statusMessage = (status: string | null): string | null => {
    if (status === null || status === '') {
        return null;
    }

    return FORTIFY_STATUS_MESSAGES[status] ?? status;
};
