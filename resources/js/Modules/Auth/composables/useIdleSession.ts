/**
 * Client half of the idle-session policy.
 *
 * Owns the activity clock, the heartbeat that keeps the server's
 * `auth.last_activity_at` in sync while the user is active, and the countdown
 * that ends in a real logout.
 *
 * Activity while the warning is visible is not consent: only "Keep working"
 * extends the session, so an abandoned tab always signs out.
 */
import { onScopeDispose, readonly, shallowRef, type Ref } from 'vue';
import { useEventListener } from '@vueuse/core';
import { useLogout } from '@/lib/auth';
import { xsrfToken } from '@/lib/http';

export interface IdleSession {
    visible: Readonly<Ref<boolean>>;
    remainingSeconds: Readonly<Ref<number>>;
    keeping: Readonly<Ref<boolean>>;
    /** A failed "keep working"; the dialog stays open so it can be retried. */
    keepError: Readonly<Ref<string | null>>;
    keepSession: () => Promise<void>;
    logout: () => void;
}

export interface IdleSessionOptions {
    warnAfterSeconds: number;
    graceSeconds: number;
    keepAliveEndpoint: string;
    logoutEndpoint: string;
}

const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'touchstart', 'scroll'];
const TICK_MS = 1_000;
const HEARTBEAT_MS = 60_000;

export function useIdleSession(options: IdleSessionOptions): IdleSession {
    const visible = shallowRef(false);
    const remainingSeconds = shallowRef(options.graceSeconds);
    const keeping = shallowRef(false);
    const keepError = shallowRef<string | null>(null);

    let lastActivity = Date.now();
    let lastHeartbeat = Date.now();
    let deadline = 0;
    let logoutStarted = false;
    const performLogout = useLogout(options.logoutEndpoint);

    const post = async (url: string): Promise<void> => {
        const response = await fetch(url, {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
                Accept: 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                'X-XSRF-TOKEN': xsrfToken(),
            },
            // A hung keep-alive must not leave the dialog "keeping" forever.
            signal: AbortSignal.timeout(10_000),
        });

        if (response.status === 401 || response.status === 419) {
            // The session is already gone; a hard visit is the only recovery.
            window.location.assign('/login');

            throw new Error('Your session expired.');
        }

        // Treating a 5xx as success would close the dialog while the server
        // deadline stayed put.
        if (!response.ok) {
            throw new Error('The keep-alive request was rejected.');
        }
    };

    const heartbeat = async (): Promise<void> => {
        lastHeartbeat = Date.now();

        try {
            await post(options.keepAliveEndpoint);
        } catch {
            // Transient: the next tick retries while the user remains active.
        }
    };

    const logout = (): void => {
        if (!logoutStarted) {
            logoutStarted = true;
            performLogout();
        }
    };

    const keepSession = async (): Promise<void> => {
        if (keeping.value) {
            return;
        }

        keeping.value = true;
        keepError.value = null;

        try {
            await post(options.keepAliveEndpoint);
            lastActivity = lastHeartbeat = Date.now();
            remainingSeconds.value = options.graceSeconds;
            visible.value = false;
        } catch {
            // Re-arm the grace window: closing here would claim an extension
            // that did not happen.
            deadline = Date.now() + options.graceSeconds * 1_000;
            remainingSeconds.value = options.graceSeconds;
            keepError.value =
                'The session could not be kept alive. Check your connection and try again.';
        } finally {
            keeping.value = false;
        }
    };

    const tick = (): void => {
        if (logoutStarted) {
            return;
        }

        const now = Date.now();

        if (visible.value) {
            remainingSeconds.value = Math.max(0, Math.ceil((deadline - now) / 1_000));

            if (remainingSeconds.value === 0) {
                logout();
            }

            return;
        }

        if (Math.floor((now - lastActivity) / 1_000) >= options.warnAfterSeconds) {
            // No heartbeat here. Every request restarts the server window, which
            // would extend the session without consent.
            deadline = now + options.graceSeconds * 1_000;
            remainingSeconds.value = options.graceSeconds;
            visible.value = true;
        } else if (now - lastHeartbeat >= HEARTBEAT_MS) {
            void heartbeat();
        }
    };

    for (const event of ACTIVITY_EVENTS) {
        useEventListener(
            window,
            event,
            () => {
                if (!visible.value) {
                    lastActivity = Date.now();
                }
            },
            { passive: true },
        );
    }

    const interval = window.setInterval(tick, TICK_MS);
    onScopeDispose(() => window.clearInterval(interval));

    return {
        visible: readonly(visible),
        remainingSeconds: readonly(remainingSeconds),
        keeping: readonly(keeping),
        keepError: readonly(keepError),
        keepSession,
        logout,
    };
}
