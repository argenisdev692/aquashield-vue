<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api;

use App\Actions\Auth\ClearLoginFailuresAction;
use App\Actions\Auth\RecordFailedLoginAction;
use App\Actions\Auth\VerifyPasswordAction;
use App\Data\Auth\AuthTokenData;
use App\Data\Auth\UserData;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\Auth\LoginRequest;
use App\Models\User;
use App\Support\AccountAccess;
use App\Support\AdminSecondFactor;
use App\Support\AuthRequestContext;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Laravel\Fortify\Contracts\TwoFactorAuthenticationProvider;
use Laravel\Fortify\Fortify;
use Shared\Domain\Enums\Role as RoleName;
use Shared\Domain\Ports\AuditPort;
use Shared\Domain\Ports\StoragePort;
use Throwable;

/**
 * Sanctum token surface for mobile/external clients.
 *
 * The web stays on Fortify sessions; this controller is deliberately a second
 * transport over the same user, password and TOTP rules. It never puts a raw
 * Eloquent model on the wire (Spatie Data allowlist) and never logs a password
 * or a token.
 */
final class AuthController extends Controller
{
    public function __construct(
        private readonly TwoFactorAuthenticationProvider $twoFactor,
        private readonly AuditPort $audit,
        private readonly StoragePort $storage,
        private readonly RecordFailedLoginAction $recordFailedLogin,
        private readonly VerifyPasswordAction $verifyPassword,
        private readonly ClearLoginFailuresAction $clearLoginFailures,
    ) {}

    public function login(LoginRequest $request): AuthTokenData
    {
        $email = Str::lower($request->string('email')->toString());
        $user = $this->verifyPassword->execute(
            User::query()->where('email', $email)->first(),
            $request->string('password')->toString(),
        );

        if ($user === null) {
            $this->auditFailure($email);

            throw ValidationException::withMessages([
                'email' => __('auth.failed'),
            ]);
        }

        // The password was right, so the account state may be explained. The
        // lock was already applied by the password check.
        $refusal = AccountAccess::refusal($user, lockout: false);

        if ($refusal !== null) {
            $this->auditFailure($email);

            throw ValidationException::withMessages(['email' => $refusal]);
        }

        $this->assertTwoFactor($user, $request);

        if (AdminSecondFactor::isMissing($user)) {
            $this->auditFailure($email);

            throw ValidationException::withMessages(['email' => AdminSecondFactor::MESSAGE]);
        }

        // The password and the second factor both checked out: restart the
        // five-attempt budget. Web logins do this in AuthEventSubscriber.
        $this->clearLoginFailures->execute($user);

        $device = trim($request->string('device_name')->toString()) ?: 'api';
        $expiresAt = $this->expiryFor($user);

        $newToken = DB::transaction(function () use ($user, $device, $expiresAt) {
            // One active token per device name: a second login from the same
            // device rotates the credential instead of accumulating tokens.
            $user->tokens()->where('name', $device)->delete();

            return $user->createToken($device, ['*'], $expiresAt);
        });

        $this->audit('auth.api.login', $user, [
            'device_name' => $device,
            'expires_at' => $expiresAt->toIso8601String(),
        ]);

        return new AuthTokenData(
            token: $newToken->plainTextToken,
            tokenType: 'Bearer',
            expiresAt: $expiresAt->toIso8601String(),
            user: UserData::fromModel($user, $this->storage),
        );
    }

    public function refresh(Request $request): AuthTokenData
    {
        if ($request->bearerToken() === null) {
            abort(401);
        }

        $user = $this->authenticatedUser($request);
        abort_if(AdminSecondFactor::isMissing($user), 403, AdminSecondFactor::MESSAGE);
        $current = $user->currentAccessToken();
        $signedInAt = $current->created_at ?? now();
        // Refreshing renews the credential, not the sign-in: the chain ends a
        // fixed time after the password was last presented.
        $deadline = $signedInAt->copy()->addDays(max(1, (int) config('auth.hardening.api_token.max_lifetime_days', 30)));
        $expiresAt = $this->expiryFor($user)->min($deadline);

        $newToken = DB::transaction(function () use ($user, $current, $expiresAt, $signedInAt) {
            $name = (string) $current->name;
            $abilities = $current->abilities === null ? ['*'] : (array) $current->abilities;

            $current->delete();

            $token = $user->createToken($name, $abilities, $expiresAt);
            // The next refresh measures from the original sign-in.
            $token->accessToken->forceFill(['created_at' => $signedInAt])->save();

            return $token;
        });

        $this->audit('auth.api.refresh', $user, [
            'expires_at' => $expiresAt->toIso8601String(),
        ]);

        return new AuthTokenData(
            token: $newToken->plainTextToken,
            tokenType: 'Bearer',
            expiresAt: $expiresAt->toIso8601String(),
            user: UserData::fromModel($user, $this->storage),
        );
    }

    public function me(Request $request): UserData
    {
        return UserData::fromModel($this->authenticatedUser($request), $this->storage);
    }

    public function logout(Request $request): Response
    {
        if ($request->bearerToken() === null) {
            abort(401);
        }

        $user = $this->authenticatedUser($request);
        $current = $user->currentAccessToken();
        $current->delete();

        $this->audit('auth.api.logout', $user);

        return response()->noContent();
    }

    private function assertTwoFactor(User $user, LoginRequest $request): void
    {
        if (! $user->hasEnabledTwoFactorAuthentication()) {
            return;
        }

        $recoveryCode = trim($request->string('recovery_code')->toString());

        if ($recoveryCode !== '') {
            if ($this->consumeRecoveryCode($user, $recoveryCode)) {
                return;
            }

            $this->refuseSecondFactor($user, 'recovery_code', __('The provided two factor recovery code was invalid.'));
        }

        $code = trim($request->string('two_factor_code')->toString());

        if ($code === '') {
            throw ValidationException::withMessages([
                'two_factor_code' => __('Two-factor authentication is required for this account.'),
            ]);
        }

        $secret = Fortify::currentEncrypter()->decrypt((string) $user->two_factor_secret);

        if (! $this->twoFactor->verify($secret, $code)) {
            $this->refuseSecondFactor($user, 'two_factor_code', __('The provided two factor authentication code was invalid.'));
        }
    }

    /**
     * The row lock makes a code single-use even when two requests present it at
     * the same moment.
     */
    private function consumeRecoveryCode(User $user, string $recoveryCode): bool
    {
        return DB::transaction(function () use ($user, $recoveryCode): bool {
            $locked = User::query()->whereKey($user->getKey())->lockForUpdate()->firstOrFail();

            if (! in_array($recoveryCode, $locked->recoveryCodes(), true)) {
                return false;
            }

            $locked->replaceRecoveryCode($recoveryCode);

            return true;
        });
    }

    /**
     * A wrong second factor spends the same budget as a wrong password.
     *
     * @throws ValidationException
     */
    private function refuseSecondFactor(User $user, string $field, string $message): never
    {
        $this->recordFailedLogin->execute($user);
        $this->auditFailure((string) $user->email);

        throw ValidationException::withMessages([$field => $message]);
    }

    private function expiryFor(User $user): Carbon
    {
        // The enterprise policy: 1 hour for admin surfaces, 24 hours otherwise.
        return now()->addHours($user->hasAnyRole([
            RoleName::SuperAdmin->value,
            RoleName::Admin->value,
        ]) ? 1 : 24);
    }

    private function auditFailure(string $email): void
    {
        try {
            $this->audit->log('auth.api.failed', null, [
                'email' => $email,
                ...AuthRequestContext::properties(),
            ], null, 'auth');
        } catch (Throwable $exception) {
            report($exception);
        }
    }

    /**
     * @param array<string, scalar|null> $properties
     */
    private function audit(string $event, User $user, array $properties = []): void
    {
        try {
            $this->audit->log($event, $user, [
                ...$properties,
                ...AuthRequestContext::properties(),
            ], $user, 'auth');
        } catch (Throwable $exception) {
            // Audit failure must not turn a successful login into a 500.
            report($exception);
        }
    }

    private function authenticatedUser(Request $request): User
    {
        $user = $request->user();

        if (! $user instanceof User) {
            abort(401);
        }

        return $user;
    }
}
