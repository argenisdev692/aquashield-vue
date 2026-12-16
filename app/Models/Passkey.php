<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Support\Carbon;
use Laravel\Passkeys\Passkey as PackagePasskey;

/**
 * The package's passkey with a public UUIDv7: the table keeps its integer key
 * and only `uuid` crosses HTTP, the same recipe as roles and permissions.
 *
 * @property string $uuid
 * @property int $id
 * @property int $user_id
 * @property string $name
 * @property string $credential_id
 * @property array<array-key, mixed> $credential
 * @property Carbon|null $last_used_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read string|null $authenticator
 * @property-read string|null $authenticator_icon_dark
 * @property-read string|null $authenticator_icon_light
 * @property-read User|null $user
 *
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Passkey newModelQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Passkey newQuery()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Passkey query()
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Passkey whereCreatedAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Passkey whereCredential($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Passkey whereCredentialId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Passkey whereId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Passkey whereLastUsedAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Passkey whereName($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Passkey whereUpdatedAt($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Passkey whereUserId($value)
 * @method static \Illuminate\Database\Eloquent\Builder<static>|Passkey whereUuid($value)
 *
 * @mixin \Eloquent
 */
final class Passkey extends PackagePasskey
{
    use HasUuids;

    /**
     * @return list<string>
     */
    public function uniqueIds(): array
    {
        return ['uuid'];
    }

    public function getRouteKeyName(): string
    {
        return 'uuid';
    }
}
