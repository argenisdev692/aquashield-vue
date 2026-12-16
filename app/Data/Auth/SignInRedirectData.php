<?php

declare(strict_types=1);

namespace App\Data\Auth;

use Spatie\LaravelData\Attributes\MapOutputName;
use Spatie\LaravelData\Data;
use Spatie\LaravelData\Mappers\SnakeCaseMapper;

/**
 * Where the login screen goes after a code was accepted.
 */
#[MapOutputName(SnakeCaseMapper::class)]
final class SignInRedirectData extends Data
{
    public function __construct(
        public readonly bool $twoFactor,
        public readonly string $redirect,
    ) {}
}
