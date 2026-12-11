<?php

declare(strict_types=1);

namespace Modules\TaxDocuments\Data;

use Modules\TaxDocuments\Enums\PayeeKind;
use Modules\TaxDocuments\Models\TaxPayee;
use Modules\TaxDocuments\Models\W9Form;
use Spatie\LaravelData\Attributes\MapOutputName;
use Spatie\LaravelData\Data;
use Spatie\LaravelData\Mappers\SnakeCaseMapper;

/** A row of the payee list. */
#[MapOutputName(SnakeCaseMapper::class)]
final class TaxPayeeSummaryData extends Data
{
    public function __construct(
        public string $uuid,
        public PayeeKind $kind,
        public string $displayName,
        public ?W9FormSummaryData $currentForm,
    ) {}

    /** Needs `currentForm` loaded with `W9Form::SUMMARY_COLUMNS`. */
    public static function fromModel(TaxPayee $payee): self
    {
        return new self(
            uuid: $payee->uuid,
            kind: $payee->kind,
            displayName: $payee->display_name,
            currentForm: $payee->currentForm === null ? null : W9FormSummaryData::fromModel($payee->currentForm),
        );
    }
}
