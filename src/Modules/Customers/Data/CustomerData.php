<?php

declare(strict_types=1);

namespace Modules\Customers\Data;

use Modules\Customers\Models\Customer;
use Modules\Customers\Models\Property;
use Spatie\LaravelData\Attributes\MapOutputName;
use Spatie\LaravelData\Data;
use Spatie\LaravelData\Mappers\SnakeCaseMapper;

/** One customer with the properties they are linked to. Numeric ids never leave the server. */
#[MapOutputName(SnakeCaseMapper::class)]
final class CustomerData extends Data
{
    /** @param list<LinkedPropertyData> $properties */
    public function __construct(
        public readonly string $uuid,
        public readonly string $firstName,
        public readonly ?string $lastName,
        public readonly string $fullName,
        public readonly ?string $email,
        public readonly ?string $cellPhone,
        public readonly ?string $homePhone,
        public readonly ?string $occupation,
        public readonly array $properties,
        public readonly ?string $createdBy,
        public readonly ?string $createdAt,
        public readonly ?string $updatedAt,
        public readonly ?string $deletedAt,
    ) {}

    /** Needs the list relations loaded: see `CustomerBuilder::withListRelations()`. */
    public static function fromModel(Customer $customer): self
    {
        $author = $customer->user;

        return new self(
            uuid: $customer->uuid,
            firstName: $customer->first_name,
            lastName: $customer->last_name,
            fullName: $customer->fullName(),
            email: $customer->email,
            cellPhone: $customer->cell_phone,
            homePhone: $customer->home_phone,
            occupation: $customer->occupation,
            properties: array_values($customer->properties
                ->map(static fn (Property $property): LinkedPropertyData => LinkedPropertyData::fromModel($property))
                ->all()),
            createdBy: $author?->name,
            createdAt: $customer->created_at?->toIso8601String(),
            updatedAt: $customer->updated_at?->toIso8601String(),
            deletedAt: $customer->deleted_at?->toIso8601String(),
        );
    }
}
