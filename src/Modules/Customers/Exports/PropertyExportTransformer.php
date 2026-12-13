<?php

declare(strict_types=1);

namespace Modules\Customers\Exports;

use Modules\Customers\Models\Customer;
use Modules\Customers\Models\Property;
use Modules\Customers\Queries\PropertyBuilder;
use Shared\Support\SpreadsheetCell;

/** Row to column map of the property exports. Streaming and rendering stay behind `ExportPort`. */
final readonly class PropertyExportTransformer
{
    private const int CHUNK = 500;

    /** @return list<string> */
    public function headers(): array
    {
        return ['Address', 'Unit', 'City', 'State', 'Zip code', 'Country', 'Customers', 'Created at'];
    }

    /**
     * Chunked, with the relations loaded once per chunk.
     *
     * @return iterable<int, array<string, string|int|float>>
     */
    public function rows(PropertyBuilder $query): iterable
    {
        /** @var Property $property */
        foreach ($query->lazy(self::CHUNK) as $property) {
            yield [
                'address' => SpreadsheetCell::sanitise($property->address),
                'unit' => SpreadsheetCell::sanitise($property->address_2),
                'city' => SpreadsheetCell::sanitise($property->city),
                'state' => SpreadsheetCell::sanitise($property->state),
                'zip_code' => SpreadsheetCell::sanitise($property->zip_code),
                'country' => SpreadsheetCell::sanitise($property->country),
                'customers' => SpreadsheetCell::sanitise(
                    $property->customers
                        ->map(static fn (Customer $customer): string => $customer->fullName().' ('.$customer->link->role->label().')')
                        ->implode('; '),
                ),
                'created_at' => SpreadsheetCell::sanitise($property->created_at),
            ];
        }
    }
}
