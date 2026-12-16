<?php

declare(strict_types=1);

use App\Models\User;
use App\Notifications\OneTimePasswordNotification;
use App\Notifications\ResetPasswordNotification;
use Illuminate\Auth\Events\Failed;
use Illuminate\Auth\Events\Login;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Queue;
use Laravel\Fortify\Actions\EnableTwoFactorAuthentication;
use Laravel\Fortify\Events\TwoFactorAuthenticationEnabled;
use Laravel\Fortify\Events\TwoFactorAuthenticationFailed;
use Laravel\Passkeys\Events\PasskeyRegistered;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as SocialiteUser;

uses(RefreshDatabase::class);

/**
 * Regressions found by the 2026-12-16 authentication audit. Each case drives the
 * real route, from as many addresses as an attacker would use.
 */
function userWithTwoFactor(): User
{
    $user = User::factory()->create();
    app(EnableTwoFactorAuthentication::class)($user);
    $user->forceFill(['two_factor_confirmed_at' => now()])->save();

    return $user->refresh();
}

function fromAddress(int $attempt): array
{
    return ['REMOTE_ADDR' => '203.0.113.'.$attempt];
}

it('has no sign-in that takes only an authenticator code', function (): void {
    $this->post('/login/authenticator', ['email' => 'ada@example.com', 'code' => '000000'])
        ->assertNotFound();
});

it('locks the account after five wrong second factors on the token endpoint', function (): void {
    Queue::fake();
    $user = userWithTwoFactor();

    foreach (range(1, 5) as $attempt) {
        $this->withServerVariables(fromAddress($attempt))
            ->postJson('/api/auth/login', [
                'email' => $user->email,
                'password' => 'password',
                'two_factor_code' => '000000',
            ])
            ->assertJsonValidationErrors('two_factor_code');
    }

    expect($user->refresh()->locked_until?->isFuture())->toBeTrue()
        ->and(DB::table('activity_log')->where('event', 'auth.api.failed')->count())->toBe(5);
});

it('locks the account after five wrong codes on the web challenge and then ends the challenge', function (): void {
    Queue::fake();
    $user = userWithTwoFactor();
    $pending = ['login.id' => $user->getKey(), 'login.remember' => false];

    foreach (range(1, 4) as $attempt) {
        $this->withSession($pending)->post('/two-factor-challenge', ['code' => '000000']);
    }

    // Each failure counts once: a doubled listener would have locked it by now.
    expect($user->refresh()->locked_until)->toBeNull()
        ->and($user->failed_login_attempts)->toBe(4);

    $this->withSession($pending)->post('/two-factor-challenge', ['code' => '000000']);

    expect($user->refresh()->locked_until?->isFuture())->toBeTrue();

    // Past the 5/min limiter, still inside the hour.
    $this->travel(61)->seconds();

    $this->withSession($pending)
        ->post('/two-factor-challenge', ['code' => '000000'])
        ->assertRedirect(route('login'))
        ->assertSessionHasErrors('email')
        ->assertSessionMissing('login.id');
});

it('refuses a session rebuilt from a remember cookie', function (): void {
    $user = User::factory()->create();
    $user->forceFill(['remember_token' => 'remember-me-token'])->save();

    $this->withCookie(
        Auth::guard('web')->getRecallerName(),
        $user->getKey().'|remember-me-token|'.$user->getAuthPassword(),
    )
        ->get('/settings/profile')
        ->assertRedirect(route('login'));

    $this->assertGuest();
});

it('unlinks Google when the owner changes the email address', function (): void {
    Notification::fake();
    Queue::fake();
    $user = User::factory()->create(['email' => 'old@gmail.com', 'google_id' => 'google-old']);

    $this->actingAs($user)->put('/user/profile-information', [
        'first_name' => 'Ada',
        'email' => 'new@gmail.com',
        'current_password' => 'password',
    ])->assertSessionHasNoErrors();

    expect($user->refresh()->google_id)->toBeNull();
});

it('does not challenge a Google sign-in whose two-factor setup was never confirmed', function (): void {
    $user = User::factory()->create(['email' => 'ada@example.com', 'google_id' => 'google-1']);
    app(EnableTwoFactorAuthentication::class)($user);

    Socialite::shouldReceive('driver->user')->andReturn(
        SocialiteUser::fake(['id' => 'google-1', 'email' => 'ada@example.com'])
            ->setRaw(['email_verified' => true]),
    );

    $this->get('/auth/google/callback')->assertRedirect('/dashboard');

    $this->assertAuthenticatedAs($user);
});

it('answers an array shaped email with a validation error, not a server error', function (string $uri): void {
    $this->postJson($uri, ['email' => ['a@example.com'], 'password' => 'secret'])
        ->assertStatus(422);
})->with(['/login', '/login/otp', '/api/auth/login', '/forgot-password']);

it('gives the same answer to a password reset request for any address', function (string $email): void {
    Notification::fake();
    User::factory()->create(['email' => 'known@example.com']);

    $this->postJson('/forgot-password', ['email' => $email])
        ->assertOk()
        ->assertExactJson(['message' => 'If that email is registered, a password reset link is on its way.']);
})->with(['known@example.com', 'nobody@example.com']);

it('gives the same answer to a wrong email code for any account', function (string $email): void {
    Notification::fake();
    User::factory()->create(['email' => 'known@example.com']);
    User::factory()->create(['email' => 'suspended@example.com', 'status' => 'suspended']);

    $this->withSession(['otp.email' => $email])
        ->postJson('/login/otp/verify', ['code' => '000000'])
        ->assertJsonPath('errors.code.0', 'That code is invalid or has expired.');

    expect(DB::table('activity_log')->where('event', 'auth.failed')->count())->toBe(1);
})->with(['known@example.com', 'suspended@example.com', 'nobody@example.com']);

it('queues the sign-in code and reset link encrypted', function (string $notification): void {
    expect(class_implements($notification))
        ->toContain(ShouldQueue::class)
        ->toContain(ShouldBeEncrypted::class);
})->with([OneTimePasswordNotification::class, ResetPasswordNotification::class]);

it('registers each authentication listener once', function (string $event): void {
    expect(Event::getRawListeners()[$event] ?? [])->toHaveCount(1);
})->with([
    Failed::class,
    Login::class,
    TwoFactorAuthenticationEnabled::class,
    TwoFactorAuthenticationFailed::class,
    PasskeyRegistered::class,
]);

it('never lets token refreshes outlive the sign-in that started them', function (): void {
    config(['auth.hardening.api_token.max_lifetime_days' => 2]);
    $this->freezeSecond();
    $user = User::factory()->create();
    $deadline = now()->addDays(2)->toIso8601String();

    $token = $this->postJson('/api/auth/login', ['email' => $user->email, 'password' => 'password'])
        ->json('token');

    // Two refreshes, a day apart at most, so each token is still valid.
    foreach (range(1, 2) as $refresh) {
        $this->travel(23)->hours();
        $this->app['auth']->forgetGuards();

        $response = $this->withToken($token)->postJson('/api/auth/refresh')->assertOk();
        $token = $response->json('token');
    }

    expect($response->json('expires_at'))->toBe($deadline);
});

it('lets an account with a temporary password sign out of the API', function (): void {
    $user = User::factory()->create(['must_change_password' => true]);

    $this->withToken($user->createToken('pest')->plainTextToken)
        ->postJson('/api/auth/logout')
        ->assertNoContent();
});

it('does not audit a password typed into the email field', function (): void {
    $this->post('/login', ['email' => 'Secret-Passw0rd', 'password' => 'x']);

    $row = DB::table('activity_log')->where('event', 'auth.failed')->sole();

    expect((string) $row->properties)->not->toContain('secret-passw0rd');
});

it('counts email code attempts per address, not only per network', function (): void {
    $verify = fn (string $email) => $this->withSession(['otp.email' => $email])
        ->postJson('/login/otp/verify', ['code' => '000000']);

    foreach (range(1, 5) as $attempt) {
        $verify('first@example.com')->assertStatus(422);
    }

    $verify('first@example.com')->assertStatus(429);
    // A colleague behind the same office address is not shut out.
    $verify('second@example.com')->assertStatus(422);
});

it('does not let lifecycle columns be mass assigned', function (string $column): void {
    expect((new User)->isFillable($column))->toBeFalse();
})->with(['status', 'google_id', 'uuid', 'registered_by_id', 'must_change_password', 'activated_at', 'suspended_at']);
