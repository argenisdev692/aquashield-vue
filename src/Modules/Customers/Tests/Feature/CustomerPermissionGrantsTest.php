<?php

declare(strict_types=1);

use App\Models\Permission;
use App\Models\Role;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Shared\Domain\Enums\Permission as PermissionName;
use Spatie\Permission\PermissionRegistrar;

uses(RefreshDatabase::class);

/** @return list<string> */
function customerPermissionNames(): array
{
    // From the enum, so the names the code checks and the names the seeder creates must agree.
    $names = array_filter(
        PermissionName::userValues(),
        static fn (string $name): bool => str_ends_with($name, '_CUSTOMER') || str_ends_with($name, '_PROPERTIES'),
    );
    sort($names);

    return array_values($names);
}

/** @return list<string> the customer and property permissions a role holds */
function customerGrantsOf(string $role): array
{
    app(PermissionRegistrar::class)->forgetCachedPermissions();

    return Role::query()->where('name', $role)->firstOrFail()->permissions()
        ->whereIn('name', customerPermissionNames())->orderBy('name')->pluck('name')->all();
}

it('creates the eighteen customer and property permissions the code checks', function (): void {
    $this->seed(RolePermissionSeeder::class);

    expect(customerPermissionNames())->toHaveCount(18)
        ->toContain('VIEW_ANY_CUSTOMER', 'EXPORT_CUSTOMER', 'VIEW_ANY_PROPERTIES', 'BULK_RESTORE_PROPERTIES')
        // Every name the code checks exists in the database, so a typo cannot lock everybody out.
        ->and(Permission::query()->whereIn('name', customerPermissionNames())->count())->toBe(18);
});

it('gives managers everything and adjusters only the read and write slice, on a fresh install', function (): void {
    $this->seed(RolePermissionSeeder::class);

    expect(customerGrantsOf('SUPER_ADMIN'))->toBe(customerPermissionNames())
        ->and(customerGrantsOf('ADMIN'))->toBe(customerPermissionNames());

    expect(customerGrantsOf('PUBLIC_ADJUSTER'))->toBe([
        'CREATE_CUSTOMER', 'CREATE_PROPERTIES', 'UPDATE_CUSTOMER', 'UPDATE_PROPERTIES',
        'VIEW_ANY_CUSTOMER', 'VIEW_ANY_PROPERTIES', 'VIEW_CUSTOMER', 'VIEW_PROPERTIES',
    ]);
});

it('does not hand any other role a customer or property permission', function (): void {
    $this->seed(RolePermissionSeeder::class);

    $roles = Role::query()
        ->whereHas('permissions', fn ($query) => $query->whereIn('name', customerPermissionNames()))
        ->orderBy('name')
        ->pluck('name')
        ->all();

    expect($roles)->toBe(['ADMIN', 'PUBLIC_ADJUSTER', 'SUPER_ADMIN']);
});
