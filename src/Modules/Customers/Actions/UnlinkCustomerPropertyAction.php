<?php

declare(strict_types=1);

namespace Modules\Customers\Actions;

use App\Models\User;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Facades\DB;
use Modules\Customers\Models\Customer;
use Modules\Customers\Models\Property;
use Shared\Domain\Ports\AuditPort;

/** Removes the link between a customer and a property. Neither record is deleted. */
final readonly class UnlinkCustomerPropertyAction
{
    public function __construct(private AuditPort $audit) {}

    /** @throws ModelNotFoundException when the customer, the property or the link does not exist */
    public function execute(User $actor, string $customerUuid, string $propertyUuid): Customer
    {
        DB::transaction(function () use ($actor, $customerUuid, $propertyUuid): void {
            $customer = Customer::query()->where('uuid', $customerUuid)->firstOrFail();
            $property = Property::query()->lockForUpdate()->where('uuid', $propertyUuid)->firstOrFail();

            if ($customer->properties()->detach($property->getKey()) === 0) {
                throw (new ModelNotFoundException)->setModel(Property::class);
            }

            $this->audit->log(
                'customer.property_unlinked',
                $customer,
                ['property' => $property->uuid],
                $actor,
                'customers',
            );
        }, attempts: 3);

        return Customer::query()->findByUuid($customerUuid);
    }
}
