<?php

declare(strict_types=1);

namespace Modules\Customers\Actions;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Modules\Customers\Enums\PropertyRole;
use Modules\Customers\Models\Customer;
use Modules\Customers\Models\Property;
use Modules\Customers\Models\PropertyLink;
use Shared\Domain\Ports\AuditPort;

/**
 * Links a customer to a property, or changes the part they play. Repeating it is harmless.
 *
 * A property has one owner. The property row is locked, so two requests naming an owner queue instead of both
 * passing the check; the unique index is the net under that. An owner that was deleted does not hold the place:
 * its link is removed when somebody else takes it.
 */
final readonly class SetCustomerPropertyRoleAction
{
    public function __construct(private AuditPort $audit) {}

    /**
     * Only writes; a caller that answers with the customer reads it afterwards.
     *
     * @throws ValidationException when an active customer other than this one already owns the property
     */
    public function execute(User $actor, string $customerUuid, string $propertyUuid, PropertyRole $role): void
    {
        DB::transaction(function () use ($actor, $customerUuid, $propertyUuid, $role): void {
            $customer = Customer::query()->where('uuid', $customerUuid)->firstOrFail();
            $property = Property::query()->lockForUpdate()->where('uuid', $propertyUuid)->firstOrFail();

            $current = PropertyLink::query()
                ->where('customer_id', $customer->getKey())
                ->where('property_id', $property->getKey())
                ->first();

            if ($current?->role === $role) {
                return;
            }

            if ($role === PropertyRole::Owner) {
                $this->vacateOwner($actor, $customer, $property);
            }

            if ($current === null) {
                $customer->properties()->attach($property->getKey(), ['role' => $role->value]);
            } else {
                $customer->properties()->updateExistingPivot($property->getKey(), ['role' => $role->value]);
            }

            $this->audit->log(
                $current === null ? 'customer.property_linked' : 'customer.property_role_changed',
                $customer,
                ['property' => $property->uuid, 'role' => $role->value, 'previous_role' => $current?->role->value],
                $actor,
                'customers',
            );
        }, attempts: 3);
    }

    /** @throws ValidationException when an active customer other than this one already owns the property */
    private function vacateOwner(User $actor, Customer $customer, Property $property): void
    {
        $owner = PropertyLink::query()
            ->where('property_id', $property->getKey())
            ->where('role', PropertyRole::Owner->value)
            ->where('customer_id', '!=', $customer->getKey())
            ->first();

        if ($owner === null) {
            return;
        }

        $holder = Customer::query()->withTrashed()->whereKey($owner->getAttribute('customer_id'))->firstOrFail(['id', 'uuid', 'deleted_at']);

        // A deleted owner counts as nobody.
        if (! $holder->trashed()) {
            throw ValidationException::withMessages(['role' => 'This property already has an owner.']);
        }

        PropertyLink::query()
            ->where('property_id', $property->getKey())
            ->where('customer_id', $holder->getKey())
            ->delete();

        $this->audit->log(
            'property.deleted_owner_replaced',
            $property,
            ['property' => $property->uuid, 'previous_owner' => $holder->uuid],
            $actor,
            'properties',
        );
    }
}
