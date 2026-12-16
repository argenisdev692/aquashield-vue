<?php

declare(strict_types=1);

namespace App\Http\Middleware;

use App\Models\User;
use App\Support\AccountAccess;
use App\Support\AccountLockout;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;

/**
 * Ends a pending two-factor challenge for an account that may no longer sign in.
 *
 * Fortify's challenge trusts the `login.id` left by the first factor and never
 * reads the account again, so without this a lock earned by wrong codes would
 * not stop the next code from being tried. The route is Fortify's, hence the
 * match by name.
 *
 * A Google sign-in that began while the account was already locked may still
 * finish. Wrong codes are not counted during a lock, so those tries have their
 * own daily ceiling.
 */
final class RefuseIneligibleTwoFactorChallenge
{
    /** Session key: the id of the locked account Google has vouched for. */
    public const string GOOGLE_PAST_LOCK = 'login.google_past_lock';

    private const int PAST_LOCK_ATTEMPTS_PER_DAY = 10;

    public function handle(Request $request, Closure $next): Response
    {
        if (! $request->routeIs('two-factor.login.store')) {
            return $next($request);
        }

        $id = $request->session()->get('login.id');
        $user = is_int($id) ? User::query()->whereKey($id)->first() : null;
        $refusal = $user === null ? null : AccountAccess::refusal($user, lockout: false);

        if ($refusal === null && $user !== null && AccountLockout::active($user) && ! $this->mayTryPastLock($request, $user)) {
            $refusal = AccountLockout::message($user);
        }

        if ($refusal === null) {
            return $next($request);
        }

        $request->session()->forget(['login.id', 'login.remember', self::GOOGLE_PAST_LOCK]);

        throw ValidationException::withMessages(['email' => $refusal])
            ->redirectTo(route('login'));
    }

    private function mayTryPastLock(Request $request, User $user): bool
    {
        return $request->session()->get(self::GOOGLE_PAST_LOCK) === $user->getKey()
            && RateLimiter::attempt(
                'second-factor-past-lock:'.$user->uuid,
                self::PAST_LOCK_ATTEMPTS_PER_DAY,
                static fn (): bool => true,
                86_400,
            ) === true;
    }
}
