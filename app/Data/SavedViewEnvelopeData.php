<?php

declare(strict_types=1);

namespace App\Data;

use Spatie\LaravelData\Data;

/**
 * The view that was just saved.
 */
final class SavedViewEnvelopeData extends Data
{
    public function __construct(
        public readonly SavedViewData $view,
    ) {}
}
