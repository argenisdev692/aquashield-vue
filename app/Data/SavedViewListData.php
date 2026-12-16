<?php

declare(strict_types=1);

namespace App\Data;

use Spatie\LaravelData\Data;

/**
 * The saved views of one table.
 */
final class SavedViewListData extends Data
{
    /**
     * @param array<int, SavedViewData> $views
     */
    public function __construct(
        public readonly array $views,
    ) {}
}
