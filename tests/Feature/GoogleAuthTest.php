<?php

declare(strict_types=1);

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Fortify\Actions\EnableTwoFactorAuthentication;
use Laravel\Fortify\Fortify;
use Laravel\Socialite\Facades\Socialite;
use Laravel\Socialite\Two\User as SocialiteUser;
use PragmaRX\Google2FA\Google2FA;

uses(RefreshDatabase::class);

function fakeGoogleIdentity(string $id): void
{
    Socialite::shouldReceive('driver->user')->andReturn(
        SocialiteUser::fake(['id' => $id, 'email' => 'ada@example.com'])
            ->setRaw(['email_verified' => true]),
    );
}

function lockedGoogleUserWithTwoFactor(): User
{
    $user = User::factory()->create(['email' => 'ada@example.com', 'google_id' => 'google-locked-2fa']);

    app(EnableTwoFactorAuthentication::class)($user);
    $user->forceFill(['two_factor_confirmed_at' => now(), 'locked_until' => now()->addHour()])->save();

    fakeGoogleIdentity('google-locked-2fa');

    return $user->refresh();
}

function currentAuthenticatorCode(User $user): string
{
    /** @var string $secret */
    $secret = Fortify::currentEncrypter()->decrypt($user->two_factor_secret);

    return (string) app(Google2FA::class)->getCurrentOtp($secret);
}

test('the google entry point redirects to google', function () {
    $this->get('/auth/google')->assertRedirectContains('accounts.google.com');
});

test('a verified google identity links an existing verified password account', function () {
    $user = User::factory()->create(['email' => 'ada@example.com']);

    Socialite::shouldReceive('driver->user')->andReturn(
        SocialiteUser::fake(['id' => 'google-8', 'email' => 'ada@example.com'])
            ->setRaw(['email_verified' => true]),
    );

    $this->get('/auth/google/callback')->assertRedirect('/dashboard');

    $user->refresh();

    expect($user->google_id)->toBe('google-8')
        ->and($user->email_verified_at)->not->toBeNull();
});

test('a verified google identity is refused for an unverified local account', function () {
    $user = User::factory()->unverified()->create(['email' => 'ada@example.com']);

    Socialite::shouldReceive('driver->user')->andReturn(
        SocialiteUser::fake(['id' => 'google-8', 'email' => 'ada@example.com'])
            ->setRaw(['email_verified' => true]),
    );

    $this->get('/auth/google/callback')->assertRedirect('/login');

    $this->assertGuest();

    $user->refresh();

    expect($user->google_id)->toBeNull()
        ->and($user->email_verified_at)->toBeNull();
});

test('a google account never seizes an address linked to another google id', function () {
    User::factory()->create(['email' => 'ada@example.com', 'google_id' => 'google-owner']);

    Socialite::shouldReceive('driver->user')->andReturn(
        SocialiteUser::fake(['id' => 'google-intruder', 'email' => 'ada@example.com'])
            ->setRaw(['email_verified' => true]),
    );

    $this->get('/auth/google/callback')->assertRedirect('/login');

    $this->assertGuest();
});

test('an unverified google email is refused', function () {
    Socialite::shouldReceive('driver->user')->andReturn(
        SocialiteUser::fake(['id' => 'google-9', 'email' => 'ada@example.com'])
            ->setRaw(['email_verified' => false]),
    );

    $this->get('/auth/google/callback')->assertRedirect('/login');

    $this->assertGuest();
    $this->assertDatabaseMissing('users', ['email' => 'ada@example.com']);
});

test('a callback without a valid state is refused', function () {
    $this->get('/auth/google/callback')->assertRedirect('/login');

    $this->assertGuest();
});

test('a google identity with two factor is sent to the challenge', function () {
    $user = User::factory()->create([
        'email' => 'ada@example.com',
        'google_id' => 'google-2fa',
    ]);

    app(EnableTwoFactorAuthentication::class)($user);
    $user->forceFill(['two_factor_confirmed_at' => now()])->save();

    Socialite::shouldReceive('driver->user')->andReturn(
        SocialiteUser::fake(['id' => 'google-2fa', 'email' => 'ada@example.com'])
            ->setRaw(['email_verified' => true]),
    );

    $this->get('/auth/google/callback')->assertRedirect('/two-factor-challenge');

    $this->assertGuest();
});

test('an unknown google identity is refused and never creates an account', function () {
    Socialite::shouldReceive('driver->user')->andReturn(
        SocialiteUser::fake(['id' => 'google-unknown', 'email' => 'new-person@example.com'])
            ->setRaw(['email_verified' => true]),
    );

    $this->get('/auth/google/callback')->assertRedirect('/login');

    $this->assertGuest();
    $this->assertDatabaseMissing('users', ['email' => 'new-person@example.com']);
});

// Google cannot be guessed, so a stranger failing passwords must not shut the owner out.
test('a google identity signs in while the password lock is active', function () {
    $user = User::factory()->create([
        'email' => 'ada@example.com',
        'google_id' => 'google-locked',
        'locked_until' => now()->addHour(),
    ]);

    fakeGoogleIdentity('google-locked');

    $this->get('/auth/google/callback')->assertRedirect('/dashboard');

    $this->assertAuthenticatedAs($user);
    expect($user->refresh()->locked_until)->toBeNull();
});

test('a locked account with two factor can finish a google sign-in', function () {
    $user = lockedGoogleUserWithTwoFactor();

    $this->get('/auth/google/callback')->assertRedirect('/two-factor-challenge');
    $this->post('/two-factor-challenge', ['code' => currentAuthenticatorCode($user)])
        ->assertRedirect('/dashboard');

    $this->assertAuthenticatedAs($user);
});

// Wrong codes are not counted while locked, so these tries need their own ceiling.
test('a locked account gets ten second-factor tries a day after google', function () {
    $user = lockedGoogleUserWithTwoFactor();

    foreach (range(1, 2) as $round) {
        $this->get('/auth/google/callback');

        foreach (range(1, 5) as $attempt) {
            $this->post('/two-factor-challenge', ['code' => '000000']);
        }

        $this->travel(61)->seconds();
    }

    $this->get('/auth/google/callback');
    $this->post('/two-factor-challenge', ['code' => currentAuthenticatorCode($user)])
        ->assertRedirect(route('login'))
        ->assertSessionHasErrors('email')
        ->assertSessionMissing('login.id');

    $this->assertGuest();
});

test('a suspended google account is refused', function () {
    User::factory()->suspended()->create([
        'email' => 'ada@example.com',
        'google_id' => 'google-suspended',
    ]);

    Socialite::shouldReceive('driver->user')->andReturn(
        SocialiteUser::fake(['id' => 'google-suspended', 'email' => 'ada@example.com'])
            ->setRaw(['email_verified' => true]),
    );

    $this->get('/auth/google/callback')->assertRedirect('/login');

    $this->assertGuest();
});
