<?php

declare(strict_types=1);

namespace App\Providers;

use App\Actions\Auth\VerifyPasswordAction;
use App\Actions\Fortify\ResetUserPassword;
use App\Actions\Fortify\UpdateUserPassword;
use App\Actions\Fortify\UpdateUserProfileInformation;
use App\Http\Responses\PasswordResetLinkRequestedResponse;
use App\Http\Responses\PasswordResetRefusedResponse;
use App\Models\Passkey;
use App\Models\User;
use App\Support\AccountAccess;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Laravel\Fortify\Actions\RedirectIfTwoFactorAuthenticatable;
use Laravel\Fortify\Contracts\FailedPasswordResetLinkRequestResponse;
use Laravel\Fortify\Contracts\FailedPasswordResetResponse;
use Laravel\Fortify\Contracts\SuccessfulPasswordResetLinkRequestResponse;
use Laravel\Fortify\Features;
use Laravel\Fortify\Fortify;
use Laravel\Passkeys\Contracts\PasskeyUser;
use Laravel\Passkeys\Passkeys;

class FortifyServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // Set before any provider boots: the package binds its route parameter
        // to whatever model is configured at that point.
        Passkeys::usePasskeyModel(Passkey::class);

        $this->app->bind(FailedPasswordResetLinkRequestResponse::class, PasswordResetLinkRequestedResponse::class);
        $this->app->bind(SuccessfulPasswordResetLinkRequestResponse::class, PasswordResetLinkRequestedResponse::class);
        $this->app->bind(FailedPasswordResetResponse::class, PasswordResetRefusedResponse::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Fortify::updateUserProfileInformationUsing(UpdateUserProfileInformation::class);
        Fortify::updateUserPasswordsUsing(UpdateUserPassword::class);
        Fortify::resetUserPasswordsUsing(ResetUserPassword::class);
        Fortify::redirectUserForTwoFactorAuthenticationUsing(RedirectIfTwoFactorAuthenticatable::class);

        /*
         * Password sign-in is the only web transport where Fortify owns the
         * credential check. An unknown account, a locked one and a wrong password
         * all take Fortify's `auth.failed` path; the account state is explained
         * only to someone who proved the password.
         */
        Fortify::authenticateUsing(function (Request $request): ?User {
            $user = app(VerifyPasswordAction::class)->execute(
                User::query()->where('email', self::submittedEmail($request))->first(),
                (string) $request->input('password'),
            );

            if ($user === null) {
                return null;
            }

            AccountAccess::assertCanSignIn($user);

            return $user;
        });

        Fortify::loginView(fn () => inertia('Auth/Login', [
            'canResetPassword' => Features::enabled(Features::resetPasswords()),
            'status' => session('status'),
            // Local convenience only. The password lives in .env (never in
            // source); when it is absent the demo block is not rendered.
            'demoCredentials' => app()->isLocal() && config('seed.user_password') ? [
                'email' => 'demo@aquashield.test',
                'password' => config('seed.user_password'),
                'name' => 'AquaShield Demo',
            ] : null,
        ]));
        Fortify::requestPasswordResetLinkView(fn () => inertia('Auth/ForgotPassword', [
            'status' => session('status'),
        ]));
        Fortify::resetPasswordView(fn (Request $request) => inertia('Auth/ResetPassword', [
            'email' => $request->input('email'),
            'token' => $request->route('token'),
        ]));
        Fortify::verifyEmailView(function (Request $request) {
            $user = $request->user();

            return inertia('Auth/VerifyEmail', [
                'status' => session('status'),
                'email' => $user instanceof User ? $user->email : null,
            ]);
        });
        Fortify::confirmPasswordView(fn () => inertia('Auth/ConfirmPassword'));
        Fortify::twoFactorChallengeView(fn () => inertia('Auth/TwoFactorChallenge'));

        RateLimiter::for('login', function (Request $request) {
            $throttleKey = Str::transliterate(self::submittedEmail($request).'|'.$request->ip());

            return [
                Limit::perMinute(5)->by($throttleKey),
                // The per-account budget alone lets an attacker vary the
                // submitted email and write an `auth.failed` audit row per
                // address. A per-IP ceiling bounds that traffic.
                Limit::perMinute(20)->by('login-ip:'.$request->ip()),
            ];
        });

        RateLimiter::for('two-factor', function (Request $request) {
            return Limit::perMinute(5)->by($request->session()->get('login.id'));
        });

        RateLimiter::for('passkeys', function (Request $request) {
            $credentialId = $request->input('credential.id');
            $subject = is_string($credentialId) && $credentialId !== ''
                ? $credentialId
                : $request->session()->getId();

            return [
                Limit::perMinute(10)->by($subject.'|'.$request->ip()),
                // The credential id is chosen by the client, so it cannot be the
                // only bound.
                Limit::perMinute(30)->by('passkeys-ip:'.$request->ip()),
            ];
        });

        /*
         * `laravel/passkeys` defaults the post-ceremony redirect to "/", which
         * is the marketing entry, not the workspace. The rest of the package
         * config is left at its defaults: relying party and allowed origin are
         * derived from APP_URL, which is the value that has to be right anyway.
         */
        config(['passkeys.redirect' => '/dashboard']);

        /*
         * Passkey sign-in never reaches `authenticateUsing`, so the account gate
         * is repeated here. The password lock is not applied: a passkey cannot be
         * guessed, and the lock must not let a stranger shut the owner out.
         */
        Passkeys::authorizeLoginUsing(function (Request $request, PasskeyUser $user): bool {
            if (! $user instanceof User) {
                return false;
            }

            AccountAccess::assertCanSignIn($user, field: 'credential', lockout: false);

            return true;
        });

        /*
         * Email one-time-code login. Sending is capped per email+IP so an
         * attacker cannot turn the endpoint into a mail bomb, and verification
         * is capped per IP so a six-digit code cannot be brute-forced. The
         * package keeps its own per-user attempt budget. The send response is
         * deliberately identical for known and unknown addresses — the
         * throttle is the abuse control, not enumeration.
         */
        RateLimiter::for('otp-send', function (Request $request) {
            $email = self::submittedEmail($request);

            return [
                Limit::perMinute(3)->by($email.'|'.$request->ip()),
                // Per-IP ceiling: the email+IP key alone lets one host cycle
                // through addresses and turn the endpoint into a mail bomb.
                Limit::perMinute(10)->by('otp-send-ip:'.$request->ip()),
            ];
        });

        RateLimiter::for('otp-verify', function (Request $request) {
            // Staff may share one office address, so the tight budget follows the
            // e-mail being verified and the address only has a wider ceiling. The
            // package enforces its own per-account budget.
            $email = $request->session()->get('otp.email');

            return [
                Limit::perMinute(5)->by('otp-verify:'.(is_string($email) ? $email : '').'|'.$request->ip()),
                Limit::perMinute(30)->by('otp-verify-ip:'.$request->ip()),
            ];
        });

        // The web and API credentials are different transports, so each gets its
        // own bucket: an API client cannot exhaust a user's web login budget.
        RateLimiter::for('api-login', function (Request $request) {
            $email = self::submittedEmail($request);

            return [
                Limit::perMinute(5)->by($email.'|'.$request->ip()),
                Limit::perMinute(20)->by('api-login-ip:'.$request->ip()),
            ];
        });

        RateLimiter::for('api', function (Request $request) {
            $user = $request->user();

            return Limit::perMinute(60)->by(
                $user?->getAuthIdentifier() ?? $request->ip()
            );
        });
    }

    /**
     * Limiters run before validation, so the input may still be any shape.
     */
    private static function submittedEmail(Request $request): string
    {
        $email = $request->input('email');

        return is_string($email) ? Str::lower($email) : '';
    }
}
