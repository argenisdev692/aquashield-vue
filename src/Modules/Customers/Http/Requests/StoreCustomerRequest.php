<?php

declare(strict_types=1);

namespace Modules\Customers\Http\Requests;

final class StoreCustomerRequest extends CustomerRequest
{
    protected function creating(): bool
    {
        return true;
    }
}
