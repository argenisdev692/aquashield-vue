<?php

declare(strict_types=1);

namespace Modules\Customers\Models;

use App\Models\User;
use Database\Factories\PropertyFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Table;
use Illuminate\Database\Eloquent\Attributes\UseEloquentBuilder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\HasBuilder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Modules\Customers\Queries\PropertyBuilder;
use Spatie\Activitylog\Models\Concerns\LogsActivity;
use Spatie\Activitylog\Support\LogOptions;

/**
 * An insured building, registered once whoever owns it. The fingerprint of its address is server-owned.
 *
 * @property int $id
 * @property string $uuid
 * @property string $address
 * @property string|null $address_2
 * @property string $city
 * @property string $state
 * @property string $zip_code
 * @property string $country
 * @property float|null $latitude
 * @property float|null $longitude
 * @property string $fingerprint
 * @property int|null $created_by_id
 * @property-read User|null $user
 * @property-read PropertyLink $link only on a property loaded through `Customer::properties()`
 *
 * @mixin \Eloquent
 */
#[Table('properties')]
#[Fillable(['address', 'address_2', 'city', 'state', 'zip_code', 'country', 'latitude', 'longitude'])]
#[UseEloquentBuilder(PropertyBuilder::class)]
final class Property extends Model
{
    /** @use HasBuilder<PropertyBuilder> */
    use HasBuilder;

    /** @use HasFactory<PropertyFactory> */
    use HasFactory;

    use HasUuids, LogsActivity, SoftDeletes;

    /** @var list<string> */
    protected $hidden = ['id', 'created_by_id', 'fingerprint'];

    /** One line for a person: "12 Oak St, Apt 3, Miami, FL 33101". */
    public function fullAddress(): string
    {
        return implode(', ', array_filter([
            $this->address,
            $this->address_2,
            $this->city,
            trim($this->state.' '.$this->zip_code),
        ], static fn (?string $part): bool => $part !== null && $part !== ''));
    }

    /** @return list<string> */
    public function uniqueIds(): array
    {
        return ['uuid'];
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }

    /**
     * Who added the record. Audit metadata, not ownership.
     *
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by_id')->withTrashed();
    }

    /**
     * Deleted customers are left out, as everywhere; their link stays for a restore.
     *
     * @return BelongsToMany<Customer, $this, PropertyLink, 'link'>
     */
    public function customers(): BelongsToMany
    {
        return $this->belongsToMany(Customer::class, 'customer_property')
            ->using(PropertyLink::class)
            ->as('link')
            ->withPivot('role')
            ->withTimestamps();
    }

    /**
     * The audit trail keeps the area. The street, the unit and the coordinates identify a home and stay out
     * (OWASP §9 allowlist).
     */
    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()
            ->logOnly(['city', 'state', 'zip_code', 'country'])
            ->logOnlyDirty()
            ->dontLogEmptyChanges()
            ->useLogName('properties');
    }

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'latitude' => 'float',
            'longitude' => 'float',
            'created_by_id' => 'integer',
            'created_at' => 'immutable_datetime',
            'updated_at' => 'immutable_datetime',
            'deleted_at' => 'immutable_datetime',
        ];
    }

    protected static function newFactory(): PropertyFactory
    {
        return PropertyFactory::new();
    }
}
