<?php

declare(strict_types=1);

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;
use Modules\Customers\Models\Property;
use Modules\Customers\Support\PropertyFingerprint;

/**
 * @extends Factory<Property>
 */
class PropertyFactory extends Factory
{
    /** @var class-string<Property> */
    protected $model = Property::class;

    /**
     * @return array{
     *     address: string,
     *     address_2: null,
     *     city: string,
     *     state: string,
     *     zip_code: string,
     *     country: string,
     *     latitude: null,
     *     longitude: null,
     *     fingerprint: string,
     *     created_by_id: null
     * }
     */
    public function definition(): array
    {
        $address = fake()->unique()->streetAddress();
        $zip = fake()->numerify('#####');

        return [
            'address' => $address,
            'address_2' => null,
            'city' => fake()->city(),
            'state' => 'FL',
            'zip_code' => $zip,
            'country' => 'US',
            'latitude' => null,
            'longitude' => null,
            // The factory writes the column directly, so it computes what the action would.
            'fingerprint' => PropertyFingerprint::of($address, null, $zip),
            'created_by_id' => null,
        ];
    }
}
