<?php

declare(strict_types=1);

namespace Modules\Customers\Enums;

use Shared\Application\DTOs\SelectOptionData;

/** The part a customer plays on a property. Only the owner is unique per property. */
enum PropertyRole: string
{
    case Owner = 'owner';
    case CoOwner = 'co_owner';
    case AdditionalSigner = 'additional_signer';

    public function label(): string
    {
        return match ($this) {
            self::Owner => 'Owner',
            self::CoOwner => 'Co-owner',
            self::AdditionalSigner => 'Additional signer',
        };
    }

    /** @return list<SelectOptionData> */
    public static function options(): array
    {
        return array_map(
            static fn (self $role): SelectOptionData => new SelectOptionData($role->value, $role->label()),
            self::cases(),
        );
    }
}
