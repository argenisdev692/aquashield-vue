<?php

declare(strict_types=1);

namespace Modules\Customers\Support;

use Illuminate\Validation\ValidationException;
use Modules\Customers\Enums\PropertyRole;
use Modules\Customers\Models\Customer;
use Modules\Customers\Models\CustomerProperty;
use Modules\Customers\Models\Property;

/**
 * "A property always has at least one active owner." This is the only
 * definition of the rule; every action that can break it asks here.
 *
 * Active means the customer is not deleted. The check is only sound while the
 * caller holds the locks that keep two requests from each leaving the other
 * owner in place: customers first, then properties, always in key order.
 */
final class PropertyOwnershipRule
{
    public static function hasActiveOwner(int $propertyId): bool
    {
        return CustomerProperty::query()
            ->where('property_id', $propertyId)
            ->where('role', PropertyRole::Owner->value)
            ->whereHas('customer')
            ->exists();
    }

    /** @throws ValidationException */
    public static function assertHasActiveOwner(int $propertyId, string $field, string $message): void
    {
        if (! self::hasActiveOwner($propertyId)) {
            throw ValidationException::withMessages([$field => $message]);
        }
    }

    /**
     * The same rule for many properties in one query. Deleted properties are
     * included: a restore asks before it brings them back.
     *
     * @param list<int> $propertyIds
     *
     * @throws ValidationException
     */
    public static function assertAllHaveActiveOwner(array $propertyIds, string $field, string $message): void
    {
        $someHaveNone = Property::query()
            ->withTrashed()
            ->whereKey($propertyIds)
            ->whereDoesntHave('links', static fn ($link) => $link
                ->where('role', PropertyRole::Owner->value)
                ->whereHas('customer'))
            ->exists();

        if ($someHaveNone) {
            throw ValidationException::withMessages([$field => $message]);
        }
    }

    /**
     * Lock the active properties these customers own, in key order. Taken after
     * the customers' own locks, so every writer agrees on one order.
     *
     * @param list<int> $customerIds
     */
    public static function lockPropertiesOwnedBy(array $customerIds): void
    {
        Property::query()
            ->whereIn('id', CustomerProperty::query()
                ->select('property_id')
                ->where('role', PropertyRole::Owner->value)
                ->whereIn('customer_id', $customerIds))
            ->orderBy('id')
            ->lockForUpdate()
            ->pluck('id');
    }

    /**
     * Which of these customers own an active property that nobody outside the
     * list owns, so a refused delete can say whom to look at.
     *
     * @param list<int> $customerIds
     * @return list<string> full names, oldest record first
     */
    public static function namesOfSoleOwners(array $customerIds): array
    {
        return array_values(Customer::query()
            ->whereKey($customerIds)
            ->whereHas('links', static fn ($link) => $link
                ->where('role', PropertyRole::Owner->value)
                ->whereHas('property', static fn ($property) => $property
                    ->whereDoesntHave('links', static fn ($other) => $other
                        ->where('role', PropertyRole::Owner->value)
                        ->whereNotIn('customer_id', $customerIds)
                        ->whereHas('customer'))))
            ->orderBy('id')
            ->get(['first_name', 'last_name'])
            ->map(static fn (Customer $customer): string => $customer->fullName())
            ->all());
    }

    /**
     * How many active properties would have no active owner left if these
     * customers were deleted. Call after `lockPropertiesOwnedBy()`.
     *
     * @param list<int> $customerIds
     */
    public static function countLeftOwnerless(array $customerIds): int
    {
        return Property::query()
            ->whereHas('links', static fn ($link) => $link
                ->where('role', PropertyRole::Owner->value)
                ->whereIn('customer_id', $customerIds))
            ->whereDoesntHave('links', static fn ($link) => $link
                ->where('role', PropertyRole::Owner->value)
                ->whereNotIn('customer_id', $customerIds)
                ->whereHas('customer'))
            ->count();
    }
}
