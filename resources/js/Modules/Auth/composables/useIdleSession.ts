/**
 * Client half of the idle-session policy.
 *
 * Owns the activity clock, the heartbeat that keeps the server's
 * `auth.last_activity_at` in sync while the user is active, and the countdown
 * that ends in a real logout.
 *
 * The session is shared by every tab, so the clock is too: each tab publishes
 * its last activity in `localStorage` (a timestamp, nothing else) and reads the
 * others, so an abandoned tab cannot sign out someone working in another one.
 *
 * Activity over the warning is not consent: only "Keep working" in that tab, or
 * work in another tab, extends the session.
 */
import { onScopeDispose, readonly, shallowRef, type Ref } from 'vue';
import { useEventListener } from '@vueuse/core';
import { useLogout } from '@/lib/auth';
import { xsrfToken } from '@/lib/http';

export interface IdleSession {
    visible: Readonly<Ref<boolean>>;
    remainingSeconds: Readonly<Ref<number>>;
    keeping: Readonly<Ref<boolean>>;
    /** A failed "keep working" or sign out; the dialog stays open for a retry. */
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

export const LAST_ACTIVITY_STORAGE_KEY = 'app:last-activity';

const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'touchstart', 'scroll'];
const TICK_MS = 1_000;
const HEARTBEAT_MS = 60_000;
/* `scroll` fires every frame; the other tabs only need second precision. */
const PUBLISH_EVERY_MS = 1_000;

/* A value from the future means the clock moved: it proves no activity. */
const readSharedActivity = (now: number): number => {
    try {
        const at = Number(window.localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY));

        return Number.isFinite(at) && at <= now ? at : 0;
    } catch {
        return 0;
    }
};

const writeSharedActivity = (at: number): void => {
    try {
        window.localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(at));
    } catch {
        // Storage is blocked: this tab keeps its own clock.
    }
};

export function useIdleSession(options: IdleSessionOptions): IdleSession {
    const visible = shallowRef(false);
    const remainingSeconds = shallowRef(options.graceSeconds);
    const keeping = shallowRef(false);
    const keepError = shallowRef<string | null>(null);

    let lastActivity = Date.now();
    let lastHeartbeat = Date.now();
    let heartbeatFailed = false;
    let published = 0;
    let warnedAt = 0;
    let deadline = 0;
    let logoutStarted = false;
    const performLogout = useLogout(options.logoutEndpoint);

    const recordActivity = (): void => {
        lastActivity = Date.now();

        if (lastActivity - published >= PUBLISH_EVERY_MS) {
            published = lastActivity;
            writeSharedActivity(lastActivity);
        }
    };

    /* Opening a page is activity, here and for the other tabs. */
    recordActivity();

    const openWarning = (now: number): void => {
        warnedAt = now;
        deadline = now + options.graceSeconds * 1_000;
        remainingSeconds.value = options.graceSeconds;
        visible.value = true;
    };

    const closeWarning = (): void => {
        keepError.value = null;
        remainingSeconds.value = options.graceSeconds;
        visible.value = false;
    };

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
            heartbeatFailed = false;
        } catch {
            // Transient: retried after the next interval.
            heartbeatFailed = true;
        }
    };

    const logout = (): void => {
        if (logoutStarted) {
            return;
        }

        logoutStarted = true;
        keepError.value = null;
        performLogout({
            // Without this the idle clock would stay off for the life of the tab.
            onFailure: () => {
                logoutStarted = false;
                openWarning(Date.now());
                keepError.value = 'Sign out failed. Check your connection and try again.';
            },
        });
    };

    const keepSession = async (): Promise<void> => {
        if (keeping.value) {
            return;
        }

        keeping.value = true;
        keepError.value = null;

        try {
            await post(options.keepAliveEndpoint);
            lastHeartbeat = Date.now();
            recordActivity();
            closeWarning();
        } catch {
            // Re-arm the grace window: closing here would claim an extension
            // that did not happen.
            openWarning(Date.now());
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
        const shared = readSharedActivity(now);

        if (visible.value) {
            if (shared > warnedAt) {
                lastActivity = shared;
                closeWarning();

                return;
            }

            remainingSeconds.value = Math.max(0, Math.ceil((deadline - now) / 1_000));

            if (remainingSeconds.value === 0) {
                logout();
            }

            return;
        }

        lastActivity = Math.max(lastActivity, shared);

        if (Math.floor((now - lastActivity) / 1_000) >= options.warnAfterSeconds) {
            // No heartbeat here. Every request restarts the server window, which
            // would extend the session without consent.
            openWarning(now);
        } else if (
            (lastActivity > lastHeartbeat || heartbeatFailed) &&
            now - lastHeartbeat >= HEARTBEAT_MS
        ) {
            // Only after real activity: a beat restarts the server window.
            void heartbeat();
        }
    };

    for (const event of ACTIVITY_EVENTS) {
        useEventListener(
            window,
            event,
            () => {
                if (!visible.value) {
                    recordActivity();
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
