<?php

declare(strict_types=1);

namespace Modules\TaxDocuments\Data;

use Illuminate\Support\Collection;
use Modules\TaxDocuments\Enums\PayeeKind;
use Modules\TaxDocuments\Models\TaxPayee;
use Modules\TaxDocuments\Models\W9Form;
use Spatie\LaravelData\Attributes\MapOutputName;
use Spatie\LaravelData\Data;
use Spatie\LaravelData\Mappers\SnakeCaseMapper;

/** The payee screen: who it is and every version of its W-9, newest first, as history rows. */
#[MapOutputName(SnakeCaseMapper::class)]
final class TaxPayeeHistoryData extends Data
{
    /** @param list<W9FormVersionData> $forms newest first */
    public function __construct(
        public string $uuid,
        public PayeeKind $kind,
        public string $displayName,
        public array $forms,
    ) {}

    /** @param Collection<int, W9Form> $forms loaded with `W9Form::VERSION_COLUMNS`, newest first */
    public static function fromModel(TaxPayee $payee, Collection $forms): self
    {
        return new self(
            uuid: $payee->uuid,
            kind: $payee->kind,
            displayName: $payee->display_name,
            forms: array_values($forms->map(static fn (W9Form $form): W9FormVersionData => W9FormVersionData::fromModel($form))->all()),
        );
    }
}
