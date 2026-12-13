<?php

declare(strict_types=1);

namespace Modules\Customers\Support;

/**
 * The one definition of text that reads as a phone number: digits, spaces, parentheses, dots and dashes, with a plus
 * only in front. The write path normalises nothing else, so an extension, a second number or a stray word is refused
 * instead of being folded into the stored digits.
 */
final class PhoneText
{
    private const string PATTERN = '/^\(?\+?[\d\s().\p{Pd}]+$/u';

    public static function matches(string $text): bool
    {
        return preg_match(self::PATTERN, $text) === 1;
    }

    public static function digits(string $text): string
    {
        return (string) preg_replace('/\D+/', '', $text);
    }
}
