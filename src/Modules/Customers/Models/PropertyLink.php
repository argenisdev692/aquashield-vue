<?php

declare(strict_types=1);

namespace Modules\Customers\Models;

use Illuminate\Database\Eloquent\Relations\Pivot;
use Modules\Customers\Enums\PropertyRole;

/**
 * The row between a customer and a property. It has no uuid and no route of its
 * own: it is always addressed as a customer and a property. It exists to type
 * the role.
 *
 * @property PropertyRole $role
 */
final class PropertyLink extends Pivot
{
    protected $table = 'customer_property';

    public $incrementing = false;

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'role' => PropertyRole::class,
        ];
    }
}
