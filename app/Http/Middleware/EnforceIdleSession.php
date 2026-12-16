<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

/**
 * Server-side half of the idle-session control, and the one place a web session
 * expires: after silence, or at a fixed time after sign-in however busy it is.
 *
 * The Vue dialog is UX: it warns at `warn_after_minutes` and signs out after
 * the grace period. This middleware is the trust boundary. It runs on every
 * authenticated web request, compares the session's `auth.last_activity_at`
 * with the same policy, and invalidates a session that ignored the warning.
 *
 * `server_buffer_seconds` absorbs clock/network skew: the browser may send the
 * "keep session" request a moment after its own 60-second countdown ends.
 */
final class EnforceIdleSession
{
    /**
     * Requests a tab nobody is using sends by itself. They do not count as
     * activity, so a new background poll belongs in this list.
     *
     * @var list<string>
     */
    public const array UNATTENDED_ROUTES = [
        'client-errors.store',
        'contact-supports.unread',
        'leads.new-summary',
        'backups.run-status',
        'campaigns.ai.status',
        'posts.ai.generation-status',
        'social-media.ai.status',
    ];

    public function handle(Request $request, Closure $next): Response
    {
        if ($request->user() === null) {
            return $next($request);
        }

        $session = $request->session();
        $now = now()->getTimestamp();
        $lastActivity = (int) $session->get('auth.last_activity_at', 0);

        $warnSeconds = max(1, (int) config('auth.hardening.idle.warn_after_minutes', 5)) * 60;
        $graceSeconds = max(10, (int) config('auth.hardening.idle.grace_seconds', 60));
        $bufferSeconds = max(0, (int) config('auth.hardening.idle.server_buffer_seconds', 15));
        $expiresAfter = $warnSeconds + $graceSeconds + $bufferSeconds;

        // "Remember me" is not offered. A session rebuilt from that cookie carries
        // no activity clock, so accepting it would skip the idle policy.
        $restoredFromCookie = Auth::guard('web')->viaRemember();

        $startedAt = (int) $session->get('auth.started_at', 0);
        $maxSeconds = max(1, (int) config('auth.hardening.session.max_lifetime_hours', 8)) * 3600;

        $reason = match (true) {
            $restoredFromCookie, $lastActivity > 0 && ($now - $lastActivity) > $expiresAfter => 'Your session expired because it was idle. Sign in again to continue.',
            $startedAt > 0 && ($now - $startedAt) > $maxSeconds => 'Your session reached its time limit. Sign in again to continue.',
            default => null,
        };

        if ($reason !== null) {
            Auth::guard('web')->logout();

            $session->invalidate();
            $session->regenerateToken();
            // After `invalidate`, which would drop the flag: the next page rotates
            // the history key so Back cannot decrypt the previous actor's pages.
            Inertia::clearHistory();

            if ($request->header('X-Inertia') !== null) {
                // The full visit that follows renders the sign-in page with the reason.
                $session->flash('status', $reason);

                return response()->noContent(409)->header('X-Inertia-Location', route('login'));
            }

            if ($request->expectsJson()) {
                return response()->json(['message' => $reason], 401);
            }

            return redirect()
                ->route('login')
                ->with('status', $reason);
        }

        if ($startedAt === 0) {
            $session->put('auth.started_at', $now);
        }

        // Any other authenticated request is activity: an Inertia visit, a form
        // submit, or the explicit keep-alive ping the dialog sends.
        if (! $request->routeIs(...self::UNATTENDED_ROUTES)) {
            $session->put('auth.last_activity_at', $now);
        }

        return $next($request);
    }
}
