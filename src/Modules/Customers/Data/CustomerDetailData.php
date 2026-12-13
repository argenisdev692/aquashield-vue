<?php

declare(strict_types=1);

namespace Modules\Customers\Data;

use Modules\Customers\Models\Customer;
use Spatie\LaravelData\Attributes\MapOutputName;
use Spatie\LaravelData\Data;
use Spatie\LaravelData\Mappers\SnakeCaseMapper;

/** The `customer` prop of the show and edit screens, and the API detail body. */
#[MapOutputName(SnakeCaseMapper::class)]
final class CustomerDetailData extends Data
{
    public function __construct(public readonly CustomerData $data) {}

    public static function fromModel(Customer $customer): self
    {
        return new self(CustomerData::fromModel($customer));
    }
}
