<?php

declare(strict_types=1);

namespace App\Data\Auth;

use Spatie\LaravelData\Attributes\MapOutputName;
use Spatie\LaravelData\Data;
use Spatie\LaravelData\Mappers\SnakeCaseMapper;

/**
 * The neutral answer to "send me a sign-in code". It echoes the address that was
 * typed and says nothing about whether it exists.
 */
#[MapOutputName(SnakeCaseMapper::class)]
final class OneTimePasswordSentData extends Data
{
    public function __construct(
        public readonly string $message,
        public readonly string $email,
    ) {}
}
