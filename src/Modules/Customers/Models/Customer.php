<?php

declare(strict_types=1);

namespace Modules\Customers\Models;

use App\Models\User;
use Database\Factories\CustomerFactory;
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
use Modules\Customers\Queries\CustomerBuilder;
use Spatie\Activitylog\Models\Concerns\LogsActivity;
use Spatie\Activitylog\Support\LogOptions;

/**
 * A person a claim is filed for. Office-wide: whoever may read customers reads all of them.
 *
 * @property int $id
 * @property string $uuid
 * @property string $first_name
 * @property string|null $last_name
 * @property string|null $email
 * @property string|null $cell_phone
 * @property string|null $home_phone
 * @property string|null $occupation
 * @property int|null $created_by_id
 * @property-read User|null $user
 * @property-read PropertyLink $link only on a customer loaded through `Property::customers()`
 *
 * @mixin \Eloquent
 */
#[Table('customers')]
#[Fillable(['first_name', 'last_name', 'email', 'cell_phone', 'home_phone', 'occupation'])]
#[UseEloquentBuilder(CustomerBuilder::class)]
final class Customer extends Model
{
    /** @use HasBuilder<CustomerBuilder> */
    use HasBuilder;

    /** @use HasFactory<CustomerFactory> */
    use HasFactory;

    use HasUuids, LogsActivity, SoftDeletes;

    /** @var list<string> */
    protected $hidden = ['id', 'created_by_id'];

    public function fullName(): string
    {
        return trim($this->first_name.' '.$this->last_name);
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
     * Deleted properties are left out, as everywhere; their link stays for a restore.
     *
     * @return BelongsToMany<Property, $this, PropertyLink, 'link'>
     */
    public function properties(): BelongsToMany
    {
        return $this->belongsToMany(Property::class, 'customer_property')
            ->using(PropertyLink::class)
            ->as('link')
            ->withPivot('role')
            ->withTimestamps();
    }

    /**
     * The audit trail keeps the name and the occupation. Email, phones and the street address are personal
     * contact data and stay out (OWASP §9 allowlist).
     */
    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()
            ->logOnly(['first_name', 'last_name', 'occupation'])
            ->logOnlyDirty()
            ->dontLogEmptyChanges()
            ->useLogName('customers');
    }

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'created_by_id' => 'integer',
            'created_at' => 'immutable_datetime',
            'updated_at' => 'immutable_datetime',
            'deleted_at' => 'immutable_datetime',
        ];
    }

    protected static function newFactory(): CustomerFactory
    {
        return CustomerFactory::new();
    }
}
