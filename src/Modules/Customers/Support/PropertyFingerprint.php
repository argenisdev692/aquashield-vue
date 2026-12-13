<?php

declare(strict_types=1);

namespace Modules\Customers\Support;

use Illuminate\Support\Str;

/**
 * The one definition of "the same property". The street, the unit and the
 * five-digit zip are compared without case, punctuation or stray spaces, so
 * "12 Oak St., Apt 3" and "12 oak st apt 3" are one building. A different unit
 * is a different property. Abbreviations ("Street" and "St") are not folded.
 */
final class PropertyFingerprint
{
    public static function of(string $address, ?string $address2, string $zipCode): string
    {
        return hash('sha256', implode('|', [
            self::fold($address),
            self::fold((string) $address2),
            substr(self::fold($zipCode), 0, 5),
        ]));
    }

    private static function fold(string $value): string
    {
        $letters = (string) preg_replace('/[^\p{L}\p{N}]+/u', ' ', Str::lower($value));

        return trim($letters);
    }
}
