<?php

declare(strict_types=1);

namespace Modules\Customers\Tests\Support;

use App\Models\Role;
use App\Models\User;
use Modules\Customers\Enums\PropertyRole;
use Modules\Customers\Models\Customer;
use Modules\Customers\Models\Property;
use Modules\Customers\Support\PropertyFingerprint;

/** Builders shared by the Customers tests: real users with the seeded grants, real rows, real links. */
final class CustomerFixtures
{
    /** A user holding a seeded role, so a test runs with the grants production gives it. */
    public static function user(string $role): User
    {
        $user = User::factory()->create();
        $user->assignRole(Role::query()->where('name', $role)->where('guard_name', 'web')->firstOrFail());

        return $user;
    }

    /** @param array<string, mixed> $attributes */
    public static function customer(array $attributes = []): Customer
    {
        return Customer::factory()->create($attributes);
    }

    /** @param array<string, mixed> $attributes */
    public static function property(array $attributes = []): Property
    {
        $property = Property::factory()->make($attributes);
        $property->fingerprint = PropertyFingerprint::of($property->address, $property->address_2, $property->zip_code);
        $property->save();

        return $property;
    }

    public static function link(Customer $customer, Property $property, PropertyRole $role = PropertyRole::Owner): void
    {
        $customer->properties()->attach($property->getKey(), ['role' => $role->value]);
    }

    /**
     * @param array<string, mixed> $overrides
     * @return array<string, mixed>
     */
    public static function customerPayload(array $overrides = []): array
    {
        return [
            'first_name' => 'Maria',
            'last_name' => 'Gonzalez',
            'email' => 'maria.gonzalez@example.com',
            'cell_phone' => '(305) 555-0101',
            'home_phone' => null,
            'occupation' => 'Teacher',
            ...$overrides,
        ];
    }

    /**
     * @param array<string, mixed> $overrides
     * @return array<string, mixed>
     */
    public static function propertyPayload(array $overrides = []): array
    {
        return [
            'address' => '12 Oak Street',
            'address_2' => null,
            'city' => 'Miami',
            'state' => 'FL',
            'zip_code' => '33101',
            ...$overrides,
        ];
    }
}
