<?php

declare(strict_types=1);

use App\Models\Role;
use App\Models\User;
use App\Support\AdminSecondFactor;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Laravel\Fortify\Actions\EnableTwoFactorAuthentication;
use Shared\Domain\Enums\Role as RoleName;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    config(['auth.hardening.mfa.require_for_admins' => true]);
});

function accountWithRole(?RoleName $role, bool $twoFactor = false): User
{
    $user = User::factory()->create(['password' => Hash::make('password')]);

    if ($role !== null) {
        $user->assignRole(Role::findOrCreate($role->value, 'web'));
    }

    if ($twoFactor) {
        app(EnableTwoFactorAuthentication::class)($user);
        $user->forceFill(['two_factor_confirmed_at' => now()])->save();
    }

    return $user->refresh();
}

it('holds an administrator without two-factor on the security tab', function (RoleName $role): void {
    $this->actingAs(accountWithRole($role))
        ->get('/dashboard')
        ->assertRedirect(route('settings.profile.edit').'#security')
        ->assertSessionHas('status', AdminSecondFactor::MESSAGE);
})->with([RoleName::SuperAdmin, RoleName::Admin]);

it('refuses the same account over json', function (): void {
    $this->actingAs(accountWithRole(RoleName::Admin))
        ->getJson('/saved-views')
        ->assertForbidden();
});

it('leaves the way to enrol open', function (): void {
    $this->actingAs(accountWithRole(RoleName::Admin))
        ->get(route('settings.profile.edit'))
        ->assertOk();
});

it('lets through an enrolled administrator and accounts that are not administrators', function (?RoleName $role, bool $twoFactor): void {
    $this->actingAs(accountWithRole($role, $twoFactor))
        ->get('/dashboard')
        ->assertOk();
})->with([
    'enrolled admin' => [RoleName::Admin, true],
    'no role' => [null, false],
]);

it('asks nothing while the switch is off', function (): void {
    config(['auth.hardening.mfa.require_for_admins' => false]);

    $this->actingAs(accountWithRole(RoleName::Admin))->get('/dashboard')->assertOk();
});

it('issues no api token to an administrator without two-factor', function (): void {
    $user = accountWithRole(RoleName::Admin);

    $this->postJson('/api/auth/login', ['email' => $user->email, 'password' => 'password'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('email');

    expect($user->tokens()->count())->toBe(0);
});

it('stops renewing the token of an administrator without two-factor', function (): void {
    $token = accountWithRole(RoleName::Admin)->createToken('phone', ['*'], now()->addHour())->plainTextToken;

    $this->withToken($token)->postJson('/api/auth/refresh')->assertForbidden();
});
