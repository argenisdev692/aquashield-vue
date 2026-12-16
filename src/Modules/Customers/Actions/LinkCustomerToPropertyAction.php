<?php

declare(strict_types=1);

namespace Modules\Customers\Actions;

use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Modules\Customers\Enums\PropertyRole;
use Modules\Customers\Models\Customer;
use Modules\Customers\Models\CustomerProperty;
use Modules\Customers\Models\Property;
use Modules\Customers\Support\PropertyOwnershipRule;

/**
 * Put a customer on a property, or change the role it already holds there. One
 * call either way, so a client never has to know which it is doing.
 *
 * A property has at most one signer per role, so three in all. A taken
 * co-owner or additional signer place is refused. The owner place is handed
 * over instead, because a property is never without an owner: the previous one
 * moves to the place the new owner leaves, or else to the first free one.
 * A deleted customer holds no place; its link goes when somebody takes it.
 *
 * Changing the last owner to another role is refused: the rule is checked once
 * the row is written, inside the transaction, so a refusal rolls it back.
 */
final readonly class LinkCustomerToPropertyAction
{
    public function execute(string $propertyUuid, string $customerUuid, PropertyRole $role): CustomerProperty
    {
        return DB::transaction(static function () use ($propertyUuid, $customerUuid, $role): CustomerProperty {
            // Customer first, then property: the order DeleteCustomersAction locks in.
            $customer = Customer::query()->where('uuid', $customerUuid)->sharedLock()->firstOrFail(['id']);
            $property = Property::query()->where('uuid', $propertyUuid)->lockForUpdate()->firstOrFail(['id']);

            $link = CustomerProperty::query()
                ->where('customer_id', $customer->id)
                ->where('property_id', $property->id)
                ->first();

            if ($link?->role === $role) {
                return $link;
            }

            self::takePlace($property->id, $customer->id, $role, $link?->role);

            if ($link === null) {
                $link = CustomerProperty::link($customer->id, $property->id, $role);
            } else {
                $link->role = $role;
                $link->save();
            }

            PropertyOwnershipRule::assertHasActiveOwner(
                $property->id,
                'role',
                'A property must keep at least one owner. Make another customer the owner instead.',
            );

            return $link;
        }, attempts: 3);
    }

    /**
     * Frees the place `$role` for this customer, or refuses. Only sound under
     * the caller's lock on the property.
     *
     * @throws ValidationException
     */
    private static function takePlace(int $propertyId, int $customerId, PropertyRole $role, ?PropertyRole $leaving): void
    {
        $others = CustomerProperty::query()
            ->with('customer:id,deleted_at')
            ->where('property_id', $propertyId)
            ->where('customer_id', '!=', $customerId)
            ->get();

        // `customer` is null when the customer is deleted: the soft-delete scope applies.
        [$active, $stale] = $others->partition(static fn (CustomerProperty $link): bool => $link->getRelationValue('customer') !== null);

        $stale->where('role', $role)->each(static fn (CustomerProperty $link) => $link->delete());

        $holder = $active->firstWhere('role', $role);

        if ($holder === null) {
            return;
        }

        if ($role !== PropertyRole::Owner) {
            throw ValidationException::withMessages([
                'role' => 'This property already has '.($role === PropertyRole::CoOwner ? 'a co-owner' : 'an additional signer').'.',
            ]);
        }

        $next = $leaving ?? collect([PropertyRole::CoOwner, PropertyRole::AdditionalSigner])
            ->first(static fn (PropertyRole $free): bool => ! $active->contains('role', $free));

        if ($next === null) {
            throw ValidationException::withMessages([
                'role' => 'This property already has three signers. Remove one first.',
            ]);
        }

        $stale->where('role', $next)->each(static fn (CustomerProperty $link) => $link->delete());

        $holder->role = $next;
        $holder->save();
    }
}
