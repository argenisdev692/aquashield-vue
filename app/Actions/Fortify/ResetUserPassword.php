<?php

declare(strict_types=1);

namespace App\Actions\Fortify;

use App\Enums\SecurityEvent;
use App\Jobs\SendSecurityAlert;
use App\Models\User;
use App\Support\AuthRequestContext;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;
use Laravel\Fortify\Contracts\ResetsUserPasswords;
use Shared\Domain\Ports\AuditPort;
use Throwable;

class ResetUserPassword implements ResetsUserPasswords
{
    use PasswordValidationRules;

    public function __construct(
        private readonly AuditPort $audit,
    ) {}

    /**
     * Validate and reset the user's forgotten password.
     *
     * @param array<string, string> $input
     *
     * @throws ValidationException
     */
    public function reset(User $user, array $input): void
    {
        Validator::make($input, [
            'password' => $this->passwordRules(),
        ])->validate();

        /*
         * A reset is the recovery path for a compromised password: the password,
         * API tokens and web sessions issued before it die with it. Passkeys and
         * two-factor stay. They are not what the mailbox recovers, and removing
         * them would let whoever controls the mailbox sign in with one factor.
         */
        DB::transaction(function () use ($user, $input): void {
            $user->forceFill([
                'password' => Hash::make($input['password']),
                // The owner has just proved the mailbox and chosen a password, so
                // neither a lock nor a temporary-password notice applies any more.
                'failed_login_attempts' => 0,
                'locked_until' => null,
                'must_change_password' => false,
            ])->save();

            $user->tokens()->delete();

            if (config('session.driver') === 'database') {
                DB::table((string) config('session.table', 'sessions'))
                    ->where('user_id', $user->getKey())
                    ->delete();
            }
        }, attempts: 3);

        $context = AuthRequestContext::properties();

        try {
            $this->audit->log('auth.password.changed', $user, $context, $user, 'auth');
        } catch (Throwable $exception) {
            report($exception);
        }

        try {
            SendSecurityAlert::forUser($user, SecurityEvent::PasswordChanged, $context);
        } catch (Throwable $exception) {
            // The password is already reset; a queue outage must not turn a
            // successful reset into a 500.
            report($exception);
        }
    }
}
