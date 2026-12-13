<?php

declare(strict_types=1);

namespace Modules\Customers\Data;

use Modules\Customers\Models\Customer;
use Modules\Customers\Models\Property;
use Spatie\LaravelData\Attributes\MapOutputName;
use Spatie\LaravelData\Data;
use Spatie\LaravelData\Mappers\SnakeCaseMapper;

/** One property with the customers linked to it. Numeric ids and the address fingerprint never leave the server. */
#[MapOutputName(SnakeCaseMapper::class)]
final class PropertyData extends Data
{
    /** @param list<LinkedCustomerData> $customers */
    public function __construct(
        public readonly string $uuid,
        public readonly string $address,
        public readonly ?string $address2,
        public readonly string $city,
        public readonly string $state,
        public readonly string $zipCode,
        public readonly string $country,
        public readonly ?float $latitude,
        public readonly ?float $longitude,
        public readonly string $fullAddress,
        public readonly array $customers,
        public readonly ?string $createdBy,
        public readonly ?string $createdAt,
        public readonly ?string $updatedAt,
        public readonly ?string $deletedAt,
    ) {}

    /** Needs the list relations loaded: see `PropertyBuilder::withListRelations()`. */
    public static function fromModel(Property $property): self
    {
        $author = $property->user;

        return new self(
            uuid: $property->uuid,
            address: $property->address,
            address2: $property->address_2,
            city: $property->city,
            state: $property->state,
            zipCode: $property->zip_code,
            country: $property->country,
            latitude: $property->latitude,
            longitude: $property->longitude,
            fullAddress: $property->fullAddress(),
            customers: array_values($property->customers
                ->map(static fn (Customer $customer): LinkedCustomerData => LinkedCustomerData::fromModel($customer))
                ->all()),
            createdBy: $author?->name,
            createdAt: $property->created_at?->toIso8601String(),
            updatedAt: $property->updated_at?->toIso8601String(),
            deletedAt: $property->deleted_at?->toIso8601String(),
        );
    }
}
