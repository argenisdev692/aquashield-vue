<?php

declare(strict_types=1);

namespace App\Http\Controllers\Auth;

use App\Data\Auth\OneTimePasswordSentData;
use App\Data\Auth\SignInRedirectData;
use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\SendOneTimePasswordRequest;
use App\Http\Requests\Auth\VerifyOneTimePasswordRequest;
use App\Models\User;
use App\Support\AccountAccess;
use App\Support\EmailCodeBudget;
use Illuminate\Auth\Events\Failed;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Illuminate\Support\Timebox;
use Illuminate\Validation\ValidationException;
use Inertia\Response;
use Spatie\OneTimePasswords\Enums\ConsumeOneTimePasswordResult;
use Throwable;

/**
 * Passwordless email login with a six-digit, single-use code.
 *
 * This is the transport for `spatie/laravel-one-time-passwords`; the package
 * owns creation, expiry, origin binding, rate limiting and consumption. The
 * controller only decides what the visitor sees:
 *
 * 1. Send is enumeration-safe: known and unknown addresses get the same
 *    redirect and status, and the response never says whether mail was sent.
 * 2. The address is held in the server-side session between the two steps, so
 *    the code cannot be replayed against a different account.
 * 3. A successful code does not bypass TOTP. The same `login.id` hand-off
 *    Fortify uses sends a 2FA-enabled account to /two-factor-challenge.
 */
final class OneTimePasswordLoginController extends Controller
{
    /**
     * One answer for an unknown, inactive, locked, throttled or wrong-code
     * attempt: anything more specific says which addresses exist.
     */
    private const string REFUSED = 'That code is invalid or has expired.';

    /**
     * Every refusal takes at least this long, so an unknown address is not
     * answered sooner than a real one.
     */
    private const int REFUSAL_FLOOR_MICROSECONDS = 200_000;

    public function create(Request $request): Response
    {
        // `?reset=1` is the "use a different email" escape from the code step.
        // Without it the session address pins the page to step two and the
        // visitor has no way back to the form.
        if ($request->boolean('reset')) {
            $request->session()->forget(['otp.email', 'status']);
        }

        $email = $request->session()->get('otp.email');
        $status = $request->session()->get('status');

        return inertia('Auth/OtpLogin', [
            'email' => is_string($email) ? $email : null,
            'status' => is_string($status) ? $status : null,
        ]);
    }

    public function send(SendOneTimePasswordRequest $request): JsonResponse|RedirectResponse
    {
        $email = Str::lower((string) $request->validated('email'));
        $user = User::query()->where('email', $email)->first();

        try {
            // An invited or suspended account must not receive a sign-in code,
            // and neither must a password-locked one: sending the code would
            // let the e-mail transport bypass the durable lock. The neutral
            // response stays identical either way. A spent wrong-code budget
            // gets no code either: it would only be refused.
            if ($user instanceof User
                && AccountAccess::refusal($user, verifiedEmail: false) === null
                && ! EmailCodeBudget::exhausted($user)) {
                $user->sendOneTimePassword();
            }
        } catch (Throwable $exception) {
            // A mail outage must not become an account-existence oracle, and it
            // must not turn a public form into a 500. Report it for operators;
            // the visitor still gets the neutral message.
            report($exception);
        }

        $request->session()->put('otp.email', $email);

        $message = 'If that email is registered, a six-digit sign-in code is on its way. It expires in two minutes.';

        if ($request->expectsJson()) {
            return response()->json(new OneTimePasswordSentData($message, $email), 202);
        }

        return to_route('otp.login')->with('status', $message);
    }

    public function verify(VerifyOneTimePasswordRequest $request): JsonResponse|RedirectResponse
    {
        $email = $request->session()->get('otp.email');

        if (! is_string($email) || $email === '') {
            if ($request->expectsJson()) {
                throw ValidationException::withMessages([
                    'code' => 'Request a new sign-in code first.',
                ]);
            }

            return to_route('otp.login')
                ->withErrors(['code' => 'Request a new sign-in code first.']);
        }

        $user = User::query()->where('email', $email)->first();
        $code = (string) $request->validated('code');

        // An unverified address is allowed through: receiving the code proves it.
        $consumed = (new Timebox)->call(function (Timebox $timebox) use ($user, $code): bool {
            if ($user === null
                || AccountAccess::refusal($user, verifiedEmail: false) !== null
                || EmailCodeBudget::exhausted($user)) {
                return false;
            }

            $result = $user->consumeOneTimePassword($code);

            if (! $result->isOk()) {
                // Only a code that was really compared tells a guesser anything.
                if ($result === ConsumeOneTimePasswordResult::IncorrectOneTimePassword) {
                    EmailCodeBudget::recordFailure($user);
                }

                return false;
            }

            EmailCodeBudget::clear($user);
            $timebox->returnEarly();

            return true;
        }, self::REFUSAL_FLOOR_MICROSECONDS);

        if ($user === null || ! $consumed) {
            event(new Failed('web', $user, ['email' => $email]));

            return $this->verificationFailed($request, self::REFUSED);
        }

        // Consuming a code delivered to the address proves ownership. This is
        // the one login transport that can promote an unverified account
        // without a separate round-trip.
        if (! $user->hasVerifiedEmail()) {
            $user->markEmailAsVerified();
        }

        $request->session()->forget('otp.email');

        if ($user->hasEnabledTwoFactorAuthentication()) {
            $request->session()->put([
                'login.id' => $user->getKey(),
                'login.remember' => false,
            ]);

            if ($request->expectsJson()) {
                return response()->json(new SignInRedirectData(true, route('two-factor.login')));
            }

            return to_route('two-factor.login');
        }

        Auth::login($user);
        $request->session()->regenerate();

        if ($request->expectsJson()) {
            return response()->json(new SignInRedirectData(false, '/dashboard'));
        }

        return redirect()->intended('/dashboard');
    }

    private function verificationFailed(
        VerifyOneTimePasswordRequest $request,
        string $message,
    ): RedirectResponse {
        if ($request->expectsJson()) {
            throw ValidationException::withMessages(['code' => $message]);
        }

        return back()->withErrors(['code' => $message]);
    }
}
