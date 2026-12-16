<?php

declare(strict_types=1);

namespace Modules\Customers\Actions;

use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Modules\Customers\Enums\PropertyRole;
use Modules\Customers\Models\Property;
use Modules\Customers\Support\PropertyFingerprint;
use Shared\Domain\Ports\AuditPort;

/**
 * The only create and update path of a property. A property is registered once: the fingerprint of its address is
 * unique among the active ones. A new property may be linked to a customer in the same transaction, so nobody
 * is left with a property that has no one on it because the second request failed.
 */
final readonly class SavePropertyAction
{
    /** Kept out of the model log because they identify a home, so a change to one is audited by its name. */
    private const array LOCATION_FIELDS = ['address', 'address_2', 'latitude', 'longitude'];

    public function __construct(
        private SetCustomerPropertyRoleAction $setRole,
        private AuditPort $audit,
    ) {}

    /**
     * @param array<string, string|float|null> $fields validated, fillable columns only
     * @param string|null $uuid the property to update; null creates one
     * @param string|null $customerUuid on create, the customer to link
     * @param PropertyRole|null $role the part that customer plays; required with `$customerUuid`
     */
    public function execute(
        User $actor,
        array $fields,
        ?string $uuid = null,
        ?string $customerUuid = null,
        ?PropertyRole $role = null,
    ): Property {
        try {
            $saved = DB::transaction(function () use ($actor, $fields, $uuid, $customerUuid, $role): Property {
                $property = $uuid === null ? new Property : Property::query()->where('uuid', $uuid)->firstOrFail();

                if (! $property->exists) {
                    // Server-owned: never mass assignable, never read from the payload.
                    $property->created_by_id = (int) $actor->id;
                }

                $property->fill($fields);
                $property->fingerprint = PropertyFingerprint::of($property->address, $property->address_2, $property->zip_code);
                $this->forgetStaleCoordinates($property, $fields);
                $property->save();
                $this->auditLocationChange($actor, $property);

                if ($customerUuid !== null && $role !== null) {
                    $this->setRole->execute($actor, $customerUuid, $property->uuid, $role);
                }

                return $property;
            }, attempts: 3);
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['address' => 'This property is already registered.']);
        }

        return Property::query()->findByUuid($saved->uuid);
    }

    /**
     * Coordinates belong to an address: when it changes and the update brings none, the old ones would point at the
     * previous place.
     *
     * @param array<string, string|float|null> $fields
     */
    private function forgetStaleCoordinates(Property $property, array $fields): void
    {
        if ($property->exists && ! array_key_exists('latitude', $fields) && $property->isDirty(['fingerprint', 'city', 'state', 'country'])) {
            $property->latitude = null;
            $property->longitude = null;
        }
    }

    /** Which street, unit or coordinate fields an update changed, never their values. */
    private function auditLocationChange(User $actor, Property $property): void
    {
        if ($property->wasRecentlyCreated) {
            return;
        }

        $changed = array_values(array_filter(self::LOCATION_FIELDS, $property->wasChanged(...)));

        if ($changed !== []) {
            $this->audit->log('property.location_changed', $property, ['changed' => $changed], $actor, 'properties');
        }
    }
}
