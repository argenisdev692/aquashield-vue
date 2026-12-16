<?php

declare(strict_types=1);

namespace App\Actions\Auth;

use App\Models\User;
use App\Support\AccountLockout;
use Illuminate\Support\Facades\Hash;

/**
 * The password check shared by the web form and the token endpoint.
 *
 * An unknown account, a locked one and a wrong password give the same answer,
 * and every branch pays for one Argon2id computation, so neither the reply nor
 * its duration says whether the address exists.
 */
final readonly class VerifyPasswordAction
{
    public function __construct(private RecordFailedLoginAction $recordFailedLogin) {}

    public function execute(?User $user, string $password): ?User
    {
        if ($user === null) {
            Hash::make($password);

            return null;
        }

        $matches = Hash::check($password, (string) $user->password);

        if (AccountLockout::active($user)) {
            return null;
        }

        if (! $matches) {
            $this->recordFailedLogin->execute($user);

            return null;
        }

        return $user;
    }
}
