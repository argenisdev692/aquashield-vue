<?php

declare(strict_types=1);

namespace App\Support;

use App\Models\User;
use Illuminate\Support\Facades\RateLimiter;

/**
 * How many wrong e-mail codes one account accepts per day.
 *
 * The code limiters only slow a guesser down, so without a daily ceiling a
 * six-digit code can be tried for as long as the attacker likes. Running out
 * pauses the code method alone: this is not the password lock, so nobody can use
 * it to keep an owner out of the other sign-in methods.
 */
final class EmailCodeBudget
{
    private const int WINDOW_SECONDS = 86_400;

    public static function exhausted(User $user): bool
    {
        return RateLimiter::tooManyAttempts(
            self::key($user),
            max(1, (int) config('auth.hardening.email_code.max_failures_per_day', 10)),
        );
    }

    public static function recordFailure(User $user): void
    {
        RateLimiter::hit(self::key($user), self::WINDOW_SECONDS);
    }

    public static function clear(User $user): void
    {
        RateLimiter::clear(self::key($user));
    }

    private static function key(User $user): string
    {
        return 'email-code-failures:'.$user->uuid;
    }
}
