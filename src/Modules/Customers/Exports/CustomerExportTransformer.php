<?php

declare(strict_types=1);

namespace Modules\Customers\Exports;

use Modules\Customers\Models\Customer;
use Modules\Customers\Models\Property;
use Modules\Customers\Queries\CustomerBuilder;
use Shared\Support\PhoneFormatter;
use Shared\Support\SpreadsheetCell;

/** Row to column map of the customer exports. Streaming and rendering stay behind `ExportPort`. */
final readonly class CustomerExportTransformer
{
    private const int CHUNK = 500;

    /** @return list<string> */
    public function headers(): array
    {
        return ['First name', 'Last name', 'Email', 'Cell phone', 'Home phone', 'Occupation', 'Properties', 'Created at'];
    }

    /** A +1 number reads as it is dialled here; any other keeps its country code. */
    private function phone(?string $e164): string
    {
        return str_starts_with((string) $e164, '+1')
            ? PhoneFormatter::national($e164, '')
            : PhoneFormatter::international($e164, '');
    }

    /**
     * Chunked, with the relations loaded once per chunk.
     *
     * @return iterable<int, array<string, string|int|float>>
     */
    public function rows(CustomerBuilder $query): iterable
    {
        /** @var Customer $customer */
        foreach ($query->lazy(self::CHUNK) as $customer) {
            yield [
                'first_name' => SpreadsheetCell::sanitise($customer->first_name),
                'last_name' => SpreadsheetCell::sanitise($customer->last_name),
                'email' => SpreadsheetCell::sanitise($customer->email),
                'cell_phone' => SpreadsheetCell::sanitise($this->phone($customer->cell_phone)),
                'home_phone' => SpreadsheetCell::sanitise($this->phone($customer->home_phone)),
                'occupation' => SpreadsheetCell::sanitise($customer->occupation),
                'properties' => SpreadsheetCell::sanitise(
                    $customer->properties
                        ->map(static fn (Property $property): string => $property->fullAddress().' ('.$property->link->role->label().')')
                        ->implode('; '),
                ),
                'created_at' => SpreadsheetCell::sanitise($customer->created_at),
            ];
        }
    }
}
