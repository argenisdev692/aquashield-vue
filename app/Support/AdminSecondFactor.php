<?php

declare(strict_types=1);

namespace App\Support;

use App\Models\User;
use Shared\Domain\Enums\Role as RoleName;

/**
 * The one statement of "must this account turn on two-factor first?".
 *
 * It asks for the authenticator app (TOTP). A passkey alone does not count: the
 * account's password would still sign in with nothing else.
 */
final class AdminSecondFactor
{
    public const string MESSAGE = 'Administrator accounts need two-factor authentication. Turn it on to continue.';

    public static function isMissing(User $user): bool
    {
        return (bool) config('auth.hardening.mfa.require_for_admins')
            && ! $user->hasEnabledTwoFactorAuthentication()
            && $user->hasAnyRole([RoleName::SuperAdmin->value, RoleName::Admin->value]);
    }
}
