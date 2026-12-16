<?php

declare(strict_types=1);

namespace App\Support;

use App\Models\User;
use Illuminate\Validation\ValidationException;
use Modules\Users\Enums\UserStatus;

/**
 * The one statement of "may this account authenticate?".
 *
 * Every sign-in transport asks it: password, passkey, e-mail code, Google, the
 * token endpoint and the two-factor challenge. Keeping the rule here prevents
 * them from drifting: a suspended account that can still mint a token is not
 * suspended. A transport states which checks do not apply to it.
 */
final class AccountAccess
{
    /**
     * Why this account may not sign in, or null when it may.
     *
     * Show the answer only to a caller who has proved a credential; to anyone
     * else it says which addresses exist.
     */
    public static function refusal(User $user, bool $lockout = true, bool $verifiedEmail = true): ?string
    {
        if ($lockout && AccountLockout::active($user)) {
            return AccountLockout::message($user);
        }

        if ($verifiedEmail && ! $user->hasVerifiedEmail()) {
            return __('Your email address is not verified. Check your inbox for the verification link, then sign in again.');
        }

        return self::messageFor($user);
    }

    /**
     * @throws ValidationException
     */
    public static function assertCanSignIn(User $user, string $field = 'email', bool $lockout = true): void
    {
        $refusal = self::refusal($user, lockout: $lockout);

        if ($refusal !== null) {
            throw ValidationException::withMessages([$field => $refusal]);
        }
    }

    public static function messageFor(User $user): ?string
    {
        return match ($user->status) {
            UserStatus::Invited => 'This account has not been activated yet. Use the link in your invitation email, or ask an administrator to resend it.',
            UserStatus::Suspended => 'This account is suspended. Contact an administrator to restore access.',
            UserStatus::Active => null,
        };
    }
}
