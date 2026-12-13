<?php

declare(strict_types=1);

namespace Modules\Customers\Data;

use Modules\Customers\Models\Customer;
use Modules\Customers\Models\Property;
use Spatie\LaravelData\Data;

/** One record a link dialog offers: enough to tell it apart, and nothing more. */
final class LinkOptionData extends Data
{
    public function __construct(
        public readonly string $uuid,
        public readonly string $label,
        public readonly ?string $detail,
    ) {}

    /** Served only to a holder of `VIEW_ANY_CUSTOMER`: the detail line is contact data. */
    public static function fromCustomer(Customer $customer): self
    {
        return new self(
            uuid: $customer->uuid,
            label: $customer->fullName(),
            detail: $customer->email ?? $customer->cell_phone ?? $customer->home_phone,
        );
    }

    public static function fromProperty(Property $property): self
    {
        return new self(uuid: $property->uuid, label: $property->fullAddress(), detail: null);
    }
}
