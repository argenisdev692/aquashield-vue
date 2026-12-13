<?php

declare(strict_types=1);

namespace Modules\Customers\Data;

use Modules\Customers\Enums\PropertyRole;
use Modules\Customers\Models\Property;
use Spatie\LaravelData\Attributes\MapOutputName;
use Spatie\LaravelData\Data;
use Spatie\LaravelData\Mappers\SnakeCaseMapper;

/** A property as it appears on a customer: enough to recognise it, plus the part the customer plays. */
#[MapOutputName(SnakeCaseMapper::class)]
final class LinkedPropertyData extends Data
{
    public function __construct(
        public readonly string $uuid,
        public readonly string $address,
        public readonly ?string $address2,
        public readonly string $city,
        public readonly string $state,
        public readonly string $zipCode,
        public readonly string $fullAddress,
        public readonly PropertyRole $role,
    ) {}

    /** Needs the customer's `properties` relation: the role comes from the link row. */
    public static function fromModel(Property $property): self
    {
        return new self(
            uuid: $property->uuid,
            address: $property->address,
            address2: $property->address_2,
            city: $property->city,
            state: $property->state,
            zipCode: $property->zip_code,
            fullAddress: $property->fullAddress(),
            role: $property->link->role,
        );
    }
}
