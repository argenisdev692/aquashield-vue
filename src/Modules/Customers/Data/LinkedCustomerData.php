<?php

declare(strict_types=1);

namespace Modules\Customers\Data;

use Modules\Customers\Enums\PropertyRole;
use Modules\Customers\Models\Customer;
use Spatie\LaravelData\Attributes\MapOutputName;
use Spatie\LaravelData\Data;
use Spatie\LaravelData\Mappers\SnakeCaseMapper;

/**
 * A customer as it appears on a property: enough to recognise them, plus the part they play. The email and the
 * phones stay on the customer's own endpoints, behind `VIEW_*_CUSTOMER`: holding a property permission alone
 * must not read them (OWASP API3).
 */
#[MapOutputName(SnakeCaseMapper::class)]
final class LinkedCustomerData extends Data
{
    public function __construct(
        public readonly string $uuid,
        public readonly string $firstName,
        public readonly ?string $lastName,
        public readonly string $fullName,
        public readonly PropertyRole $role,
    ) {}

    /** Needs the property's `customers` relation: the role comes from the link row. */
    public static function fromModel(Customer $customer): self
    {
        return new self(
            uuid: $customer->uuid,
            firstName: $customer->first_name,
            lastName: $customer->last_name,
            fullName: $customer->fullName(),
            role: $customer->link->role,
        );
    }
}
