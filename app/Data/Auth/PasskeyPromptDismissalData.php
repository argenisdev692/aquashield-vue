<?php

declare(strict_types=1);

namespace App\Data\Auth;

use Spatie\LaravelData\Data;

/**
 * Confirms that the "add a passkey" prompt will not be shown again.
 */
final class PasskeyPromptDismissalData extends Data
{
    public function __construct(
        public readonly bool $dismissed,
    ) {}
}
