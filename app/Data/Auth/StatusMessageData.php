<?php

declare(strict_types=1);

namespace App\Data\Auth;

use Spatie\LaravelData\Data;

/**
 * A JSON answer that carries only a sentence for the user.
 */
final class StatusMessageData extends Data
{
    public function __construct(
        public readonly string $message,
    ) {}
}
