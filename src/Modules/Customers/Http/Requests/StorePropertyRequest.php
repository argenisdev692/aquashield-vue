<?php

declare(strict_types=1);

namespace Modules\Customers\Http\Requests;

final class StorePropertyRequest extends PropertyRequest
{
    protected function creating(): bool
    {
        return true;
    }
}
