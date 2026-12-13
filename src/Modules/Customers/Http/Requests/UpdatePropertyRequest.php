<?php

declare(strict_types=1);

namespace Modules\Customers\Http\Requests;

final class UpdatePropertyRequest extends PropertyRequest
{
    protected function creating(): bool
    {
        return false;
    }
}
